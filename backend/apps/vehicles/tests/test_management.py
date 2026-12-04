from io import BytesIO
from tempfile import TemporaryDirectory
from datetime import timedelta
from unittest.mock import patch
from PIL import Image
from django.test import TestCase, Client, override_settings
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.files.storage import default_storage
from django.utils import timezone
from rest_framework.exceptions import ValidationError, NotFound, PermissionDenied
from apps.auctions import services as auctions
from apps.auctions.models import Auction
from apps.vehicles import services
from apps.vehicles.models import Vehicle, PhotoCleanup
from integrations.vin_api import VinUnavailable, decode

class VehicleTests(TestCase):
    def setUp(self):
        self.media = TemporaryDirectory()
        self.settings = override_settings(MEDIA_ROOT=self.media.name)
        self.settings.enable()
        self.addCleanup(self.media.cleanup)
        self.addCleanup(self.settings.disable)
        U=get_user_model()
        self.user=U.objects.create_user(username='seller')
        self.other=U.objects.create_user(username='other')
        self.admin=U.objects.create_user(username='admin',is_staff=True)
        self.data=dict(make='Honda',model='Accord',year=2003,vin='1HGCM82633A004352',description='Submitted description')
        self.v=services.save(self.user,self.data)
        self.client.force_login(self.user)
    def image(self):
        out=BytesIO();Image.new('RGB',(64,64)).save(out,'PNG')
        return SimpleUploadedFile('../../image.png',out.getvalue(),content_type='image/png')
    def draft(self):
        return auctions.save_draft(self.user,dict(vehicle_id=self.v.pk,starting_price='100',minimum_bid_increment='1',start_at=timezone.now().isoformat(),end_at=(timezone.now()+timedelta(days=1)).isoformat()))
    def evidence(self):
        with patch('integrations.vin_api.decode',return_value=dict(provider='NHTSA vPIC',vin=self.v.vin,make='HONDA',model='Accord',model_year=2003,manufacturing_year=None)):
            return services.import_vin(self.admin,self.v.pk)
    def test_create_and_normalize(self):
        v=services.save(self.user,{**self.data,'vin':self.data['vin'].lower()})
        self.assertEqual(v.vin,self.data['vin']);self.assertEqual(v.verification_status,'pending')
        self.assertEqual(self.client.get('/api/vehicles/mine/').json()['vehicles'][0]['id'],v.pk)
    def test_invalid_data_and_injection(self):
        for change in [dict(make=''),dict(model=''),dict(year=1800),dict(year=9999),dict(vin='INVALID'),dict(vin='I'*17),dict(owner_id=self.other.pk),dict(verification_status='verified'),dict(description='x'*5001)]:
            with self.assertRaises(ValidationError):services.save(self.user,{**self.data,**change})
    def test_anonymous_and_admin_creation(self):
        self.client.logout()
        self.assertEqual(self.client.post('/api/vehicles/mine/',self.data,content_type='application/json').status_code,401)
        with self.assertRaises(PermissionDenied):services.save(self.admin,self.data)
    def test_owner_edit_and_reverification(self):
        self.v.verification_status='verified';self.v.save()
        v=services.save(self.user,{**self.data,'description':'Changed'},self.v.pk)
        self.assertEqual(v.verification_status,'pending')
        with self.assertRaises(NotFound):services.save(self.other,self.data,self.v.pk)
        with self.assertRaises(NotFound):services.delete(self.other,self.v.pk,True)
    def test_cancel_delete_leaves_data(self):
        with self.assertRaises(ValidationError):services.delete(self.user,self.v.pk,False)
        self.assertTrue(Vehicle.objects.filter(pk=self.v.pk).exists())
    def test_delete_cleans_database_and_files(self):
        services.upload(self.user,self.v.pk,[self.image(),self.image()])
        names=list(self.v.photos.values_list('image',flat=True))
        with self.captureOnCommitCallbacks(execute=True):services.delete(self.user,self.v.pk,True)
        self.assertFalse(Vehicle.objects.filter(pk=self.v.pk).exists())
        for name in names:self.assertFalse(default_storage.exists(name))
        self.assertFalse(PhotoCleanup.objects.exists())
    def test_cleanup_failure_durable_and_retry(self):
        services.upload(self.user,self.v.pk,[self.image()])
        with patch('apps.vehicles.services.default_storage.delete',side_effect=OSError('offline')):
            with self.captureOnCommitCallbacks(execute=True):services.delete(self.user,self.v.pk,True)
        task=PhotoCleanup.objects.get();self.assertIn('offline',task.last_error)
        services.retry_cleanup(task.pk);self.assertFalse(PhotoCleanup.objects.exists())
    def test_auction_protects_deletion_and_published_edits(self):
        a=self.draft()
        with self.assertRaises(ValidationError):services.delete(self.user,self.v.pk,True)
        services.save(self.user,{**self.data,'description':'Draft edit'},self.v.pk)
        a.status='completed';a.save()
        with self.assertRaises(ValidationError):services.save(self.user,self.data,self.v.pk)
        with self.assertRaises(ValidationError):services.upload(self.user,self.v.pk,[self.image()])
        self.assertTrue(Auction.objects.filter(pk=a.pk).exists())
    def test_upload_validation_and_limits(self):
        for f in [SimpleUploadedFile('fake.jpg',b'not an image'),SimpleUploadedFile('big.jpg',b'x'*(5*1024*1024+1))]:
            with self.assertRaises(ValidationError):services.upload(self.user,self.v.pk,[f])
        with self.assertRaises(ValidationError):services.upload(self.user,self.v.pk,[self.image() for _ in range(11)])
        self.assertEqual(self.v.photos.count(),0)
    def test_order_primary_caption_remove_and_permissions(self):
        services.upload(self.user,self.v.pk,[self.image(),self.image()])
        first,second=list(self.v.photos.all());self.assertTrue(first.is_primary)
        services.change_photo(self.user,self.v.pk,second.pk,dict(is_primary=True,caption='Side',display_order=0))
        self.assertEqual(self.v.photos.filter(is_primary=True).get().pk,second.pk)
        services.change_photo(self.user,self.v.pk,first.pk,dict(display_order=2))
        self.assertEqual(self.v.photos.first().pk,second.pk)
        with self.assertRaises(NotFound):services.change_photo(self.other,self.v.pk,second.pk)
        name=second.image.name
        with self.captureOnCommitCallbacks(execute=True):services.change_photo(self.user,self.v.pk,second.pk)
        self.assertFalse(default_storage.exists(name));self.assertTrue(self.v.photos.get().is_primary)
    def test_private_visibility_and_direct_images(self):
        services.upload(self.user,self.v.pk,[self.image()]);p=self.v.photos.get()
        self.client.logout()
        for url in [f'/api/vehicles/{self.v.pk}/',f'/api/vehicles/{self.v.pk}/photos/{p.pk}/image/']:
            self.assertEqual(self.client.get(url).status_code,404)
        self.assertEqual(self.client.get('/api/vehicles/').json()['vehicles'],[])
        self.client.force_login(self.admin);self.assertEqual(self.client.get(f'/api/vehicles/{self.v.pk}/').status_code,200)
        e=self.evidence();services.verify(self.admin,self.v.pk,dict(decision='verified',evidence_id=e.pk,year_reviewed=True));auctions.publish(self.user,self.draft().pk)
        self.client.logout();self.assertEqual(len(self.client.get('/api/vehicles/').json()['vehicles']),1)
        response=self.client.get(f'/api/vehicles/{self.v.pk}/photos/{p.pk}/image/');self.assertEqual(response.status_code,200);response.close()
    def test_vin_import_approval_publication_and_stale(self):
        a=self.draft()
        with self.assertRaises(ValidationError):auctions.publish(self.user,a.pk)
        e=self.evidence();services.save(self.user,{**self.data,'description':'Changed'},self.v.pk)
        with self.assertRaises(ValidationError):services.verify(self.admin,self.v.pk,dict(decision='verified',evidence_id=e.pk,year_reviewed=True))
        e=self.evidence();services.verify(self.admin,self.v.pk,dict(decision='verified',evidence_id=e.pk,year_reviewed=True))
        self.assertEqual(auctions.publish(self.user,a.pk).status,'active')
    def test_admin_only_rejection_and_failure(self):
        with self.assertRaises(PermissionDenied):services.import_vin(self.user,self.v.pk)
        with self.assertRaises(PermissionDenied):services.verify(self.user,self.v.pk,dict(decision='verified'))
        services.verify(self.admin,self.v.pk,dict(decision='rejected',rejection_reason='Identity needs correction'));self.v.refresh_from_db();self.assertEqual(self.v.verification_status,'rejected')
        with patch('integrations.vin_api.urlopen',side_effect=TimeoutError()):
            with self.assertRaises(VinUnavailable):services.import_vin(self.admin,self.v.pk)
        with self.assertRaises(ValidationError):services.verify(self.admin,self.v.pk,dict(decision='verified',year_reviewed=True))
    def test_provider_bounded_invalid_and_success(self):
        with patch('integrations.vin_api.urlopen') as provider:
            response=provider.return_value.__enter__.return_value
            response.read.return_value=b'{"Results":[{"ErrorCode":"0","Make":"HONDA","Model":"Accord","ModelYear":"2003"}]}'
            self.assertEqual(decode(self.v.vin)['model_year'],2003)
            self.assertEqual(provider.call_args.kwargs['timeout'],8)
            response.read.return_value=b'{}'
            with self.assertRaises(VinUnavailable):decode(self.v.vin)
    def test_multipart_csrf(self):
        c=Client(enforce_csrf_checks=True);c.force_login(self.user)
        self.assertEqual(c.post(f'/api/vehicles/{self.v.pk}/photos/',{'images':self.image()}).status_code,403)

    def test_api_round_trip_and_photo_authorization(self):
        response=self.client.post('/api/vehicles/mine/',self.data,content_type='application/json')
        self.assertEqual(response.status_code,201);pk=response.json()['id']
        response=self.client.post(f'/api/vehicles/{pk}/photos/',{'images':[self.image(),self.image()]})
        self.assertEqual(response.status_code,201);photo=response.json()['photos'][0]
        self.client.force_login(self.other)
        self.assertEqual(self.client.patch(f'/api/vehicles/{pk}/photos/{photo["id"]}/',{'caption':'hijack'},content_type='application/json').status_code,404)
        self.assertEqual(self.client.get('/api/vehicles/pending/').status_code,403)
        self.assertEqual(self.client.post(f'/api/vehicles/{pk}/verification/',{'decision':'verified'},content_type='application/json').status_code,403)
        self.client.force_login(self.admin)
        self.assertEqual(len(self.client.get('/api/vehicles/pending/').json()['vehicles']),2)
    def test_lookup_stale_during_network_and_mismatch(self):
        def changed(vin):
            services.save(self.user,{**self.data,'model':'Civic'},self.v.pk)
            return dict(vin=vin,make='Honda',model='Accord',model_year=2003)
        with patch('integrations.vin_api.decode',side_effect=changed):
            with self.assertRaises(ValidationError):services.import_vin(self.admin,self.v.pk)
        e=self.evidence()
        with self.assertRaises(ValidationError):services.verify(self.admin,self.v.pk,dict(decision='verified',evidence_id=e.pk,year_reviewed=True))

    def test_description_is_optional(self):
        data = {k: v for k, v in self.data.items() if k != 'description'}
        response = self.client.post('/api/vehicles/mine/', data, content_type='application/json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()['description'], '')

    def test_missing_stored_image_returns_404(self):
        services.upload(self.user, self.v.pk, [self.image()])
        photo = self.v.photos.get()
        default_storage.delete(photo.image.name)
        response = self.client.get(f'/api/vehicles/{self.v.pk}/photos/{photo.pk}/image/')
        self.assertEqual(response.status_code, 404)

    def test_provider_failure_matrix_creates_no_evidence(self):
        from http.client import IncompleteRead
        from urllib.error import URLError
        for error in [TimeoutError(), URLError('offline'), IncompleteRead(b'partial')]:
            with self.subTest(error=type(error).__name__), patch('integrations.vin_api.urlopen', side_effect=error):
                self.client.force_login(self.admin)
                response = self.client.post(f'/api/vehicles/{self.v.pk}/vin-import/')
                self.assertEqual(response.status_code, 502)
        self.assertFalse(self.v.evidence.exists())
        self.v.refresh_from_db()
        self.assertEqual(self.v.verification_status, 'pending')

    def test_provider_invalid_payload_matrix(self):
        import json
        rows = [None, [], {}, {'ErrorCode':'1'}, {'ErrorCode':'0','Make':'Honda','Model':'Accord'},
                {'ErrorCode':'0','Make':'Honda','Model':'Accord','ModelYear':'bad'}]
        with patch('integrations.vin_api.urlopen') as provider:
            response = provider.return_value.__enter__.return_value
            for payload in [b'not json', b'x'*262145] + [json.dumps({'Results':[row]}).encode() for row in rows]:
                response.read.return_value = payload
                with self.subTest(payload=payload[:100]), self.assertRaises(VinUnavailable):
                    decode(self.v.vin)

    def test_csrf_json_multipart_and_origin(self):
        c = Client(enforce_csrf_checks=True)
        c.force_login(self.user)
        c.get('/api/accounts/session/')
        token = c.cookies['csrftoken'].value
        self.assertEqual(c.post('/api/vehicles/mine/', self.data, content_type='application/json').status_code, 403)
        response = c.post('/api/vehicles/mine/', self.data, content_type='application/json', HTTP_X_CSRFTOKEN=token)
        self.assertEqual(response.status_code, 201)
        pk = response.json()['id']
        self.assertEqual(c.post(f'/api/vehicles/{pk}/photos/', {'images':self.image()}, HTTP_X_CSRFTOKEN=token).status_code, 201)
        self.assertEqual(c.put(f'/api/vehicles/{pk}/', self.data, content_type='application/json', HTTP_X_CSRFTOKEN=token, HTTP_ORIGIN='https://attacker.example').status_code, 403)

    def test_auction_api_selection_publication_and_photos(self):
        services.upload(self.user, self.v.pk, [self.image()])
        selection = self.client.get('/api/auctions/vehicles/').json()['vehicles']
        self.assertIn(self.v.pk, [v['id'] for v in selection])
        auction = self.draft()
        self.assertEqual(self.client.post(f'/api/auctions/{auction.pk}/publish/').status_code, 400)
        self.client.force_login(self.admin)
        e = self.evidence()
        self.assertEqual(self.client.post(f'/api/vehicles/{self.v.pk}/verification/', dict(decision='verified', evidence_id=e.pk, year_reviewed=True), content_type='application/json').status_code, 200)
        self.client.force_login(self.user)
        self.assertEqual(self.client.post(f'/api/auctions/{auction.pk}/publish/').status_code, 200)
        self.client.logout()
        response = self.client.get(f'/api/auctions/{auction.pk}/')
        self.assertEqual(response.status_code, 200)
        photo = response.json()['vehicle']['photos'][0]
        image = self.client.get(photo['url'])
        self.assertEqual(image.status_code, 200)
        self.assertEqual(image['Cache-Control'], 'private, no-store')
        image.close()

    def reject(self, reason='Correct the submitted identity'):
        return services.verify(self.admin, self.v.pk, dict(decision='rejected', rejection_reason=reason))

    def test_rejection_invalid_reason_api_preserves_state(self):
        self.reject('Previous reason')
        self.client.force_login(self.admin)
        for fields in [{}, *[{'rejection_reason': r} for r in ['', '   \n ', None, 123, False, [], {}, 'x' * 2001]]]:
            with self.subTest(fields=fields):
                response = self.client.post(f'/api/vehicles/{self.v.pk}/verification/', {'decision': 'rejected', **fields}, content_type='application/json')
                self.assertEqual(response.status_code, 400)
                self.v.refresh_from_db()
                self.assertEqual(self.v.verification_status, 'rejected')
                self.assertEqual(self.v.verification_rejection_reason, 'Previous reason')
        Vehicle.objects.filter(pk=self.v.pk).update(verification_status='pending', verification_rejection_reason='')
        response = self.client.post(f'/api/vehicles/{self.v.pk}/verification/', {'decision':'rejected'}, content_type='application/json')
        self.assertEqual(response.status_code, 400)
        self.v.refresh_from_db()
        self.assertEqual((self.v.verification_status, self.v.verification_rejection_reason), ('pending', ''))

    def test_rejection_trimmed_persisted_and_private(self):
        self.client.force_login(self.admin)
        response = self.client.post(f'/api/vehicles/{self.v.pk}/verification/', {'decision':'rejected', 'rejection_reason':'  Correct the VIN \n'}, content_type='application/json')
        self.assertEqual(response.status_code, 200)
        self.v.refresh_from_db()
        self.assertEqual(self.v.verification_rejection_reason, 'Correct the VIN')
        for user in [self.user, self.admin]:
            self.client.force_login(user)
            self.assertEqual(self.client.get(f'/api/vehicles/{self.v.pk}/').json()['verification_rejection_reason'], 'Correct the VIN')
        self.client.force_login(self.other)
        self.assertEqual(self.client.get(f'/api/vehicles/{self.v.pk}/').status_code, 404)
        # Exercise public serializers even if legacy/inconsistent data has a private reason.
        a = self.draft()
        a.status='active'; a.save()
        self.v.verification_status='verified'; self.v.save()
        for user in [self.other, None]:
            self.client.force_login(user) if user else self.client.logout()
            self.assertNotIn('verification_rejection_reason', self.client.get(f'/api/vehicles/{self.v.pk}/').json())
            self.assertNotIn('verification_rejection_reason', self.client.get('/api/vehicles/').json()['vehicles'][0])
            self.assertNotIn('verification_rejection_reason', self.client.get(f'/api/auctions/{a.pk}/').json()['vehicle'])

    def test_seller_cannot_reject_or_inject_reason(self):
        self.reject('Original reason')
        response = self.client.post(f'/api/vehicles/{self.v.pk}/verification/', {'decision':'rejected','rejection_reason':'Injected'}, content_type='application/json')
        self.assertEqual(response.status_code, 403)
        for key in ['verification_rejection_reason', 'rejection_reason']:
            data = {**self.data, key:'Injected'}
            self.assertEqual(self.client.post('/api/vehicles/mine/', data, content_type='application/json').status_code, 400)
            self.assertEqual(self.client.put(f'/api/vehicles/{self.v.pk}/', data, content_type='application/json').status_code, 400)
        self.v.refresh_from_db()
        self.assertEqual((self.v.verification_status, self.v.verification_rejection_reason), ('rejected', 'Original reason'))

    def test_approval_clears_rejection_reason(self):
        self.reject()
        e = self.evidence()
        v = services.verify(self.admin, self.v.pk, dict(decision='verified', evidence_id=e.pk, year_reviewed=True))
        self.assertEqual((v.verification_status, v.verification_rejection_reason), ('verified', ''))

    def test_rejected_edit_clears_reason_but_noop_preserves_it(self):
        self.reject()
        v = services.save(self.user, self.data, self.v.pk)
        self.assertEqual((v.verification_status, v.verification_rejection_reason, v.revision), ('rejected', 'Correct the submitted identity', self.v.revision))
        v = services.save(self.user, {**self.data, 'description':'Corrected submission'}, self.v.pk)
        self.assertEqual((v.verification_status, v.verification_rejection_reason), ('pending', ''))
        self.assertEqual(v.revision, self.v.revision + 1)

    def test_rejected_vehicle_cannot_publish(self):
        a = self.draft()
        self.reject('x' * 2000)
        self.assertEqual(self.client.post(f'/api/auctions/{a.pk}/publish/').status_code, 400)
        a.refresh_from_db()
        self.assertEqual(a.status, 'draft')

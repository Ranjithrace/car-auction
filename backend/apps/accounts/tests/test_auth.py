from django.test import TestCase, Client
from django.contrib.auth import get_user_model

class AuthenticationTests(TestCase):
    def test_signup_login_session_logout(self):
        client = Client(enforce_csrf_checks=True)
        client.get('/api/accounts/session/')
        payload = {'name':'Test Buyer','email':'buyer@example.test','password':'Strong!Pass2026'}
        def post(path, data):
            return client.post('/api/accounts/'+path+'/', data, content_type='application/json', HTTP_X_CSRFTOKEN=client.cookies['csrftoken'].value)
        self.assertEqual(post('signup',payload).status_code,201)
        self.assertEqual(post('signup',payload).status_code,400)
        self.assertEqual(post('login',{'email':payload['email'],'password':'wrong'}).status_code,401)
        self.assertEqual(post('login',payload).status_code,200)
        self.assertEqual(client.get('/api/accounts/session/').json()['user']['role'],'user')
        self.assertTrue(get_user_model().objects.get(username=payload['email']).check_password(payload['password']))
        self.assertEqual(client.get('/api/payments/billing/').status_code,200)
        self.assertEqual(post('logout',{}).status_code,200)
        self.assertIsNone(client.get('/api/accounts/session/').json()['user'])
        self.assertEqual(client.get('/api/payments/billing/').status_code,403)


    def test_account_context_guards_shared_browser_sessions(self):
        User = get_user_model()
        a = User.objects.create_user(username="a@example.test", email="a@example.test")
        b = User.objects.create_user(username="b@example.test", email="b@example.test")
        self.client.force_login(a)
        old = self.client.get('/api/accounts/session/').json()['context']
        self.client.logout()
        self.client.force_login(b)
        updated = self.client.get('/api/accounts/session/').json()['context']
        self.assertNotEqual(old, updated)
        stale = {'HTTP_X_ACCOUNT_CONTEXT': old}
        profile = {'name': 'Changed', 'email': 'new@example.test', 'phone': ''}
        response = self.client.put('/api/accounts/profile/', profile, content_type='application/json', **stale)
        self.assertEqual((response.status_code, response.json()['code']), (409, 'account_changed'))
        self.assertEqual(self.client.get('/api/accounts/profile/', **stale).status_code, 409)
        self.assertEqual(self.client.post('/api/support/requests/', {'subject': 'Old tab', 'description': 'Old'},
                                         content_type='application/json', **stale).status_code, 409)
        self.assertEqual(self.client.post('/api/accounts/logout/', **stale).status_code, 409)
        b.refresh_from_db()
        self.assertEqual(b.email, 'b@example.test')
        self.assertEqual(self.client.get('/api/accounts/profile/', HTTP_X_ACCOUNT_CONTEXT=updated).status_code, 200)
        self.client.logout()
        self.client.force_login(b)
        self.assertEqual(self.client.get('/api/accounts/profile/', HTTP_X_ACCOUNT_CONTEXT=updated).status_code, 409)

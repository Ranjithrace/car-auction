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

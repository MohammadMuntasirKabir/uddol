#!/usr/bin/env python3
"""Build curated JSON data files for 07-flyghuri-auth from raw captures + recon outputs."""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = ROOT / 'data'

def load(name):
    return json.loads((D / name).read_text())

signup = load('signup_recon.json')
login = load('login_recon.json')
countries = load('country_raw.json')['data']
currencies = load('currency_raw.json')['data']
refcode = load('signup_refcode_probe.json')
s = signup['steps']

# ---------- 1. phone country codes (from GET /country) ----------
(D / 'phone_country_codes.json').write_text(json.dumps({
    'source': 'GET https://api.flyghuri.com/api/v1/country (X-Portal-Type: b2c)',
    'envelope': {'status': 'success', 'message': 'Country retrieve successfully', 'code': 200},
    'count': len(countries),
    'default_in_ui': '+880 (Bangladesh, iso BD)',
    'search_behaviour': 'dropdown filters case-insensitively on country name OR phone_code substring; max 64 rows rendered in scroll area',
    'note': 'phone_code values have no leading "+"; UI prepends "+". One entry per ISO country, 197 total.',
    'countries': [{'id': c['id'], 'name': c['name'], 'iso': c['iso'], 'iso3': c['iso3'], 'phone_code': c['phone_code'], 'flag': c['flag']} for c in countries],
}, indent=2))

(D / 'currencies.json').write_text(json.dumps({
    'source': 'GET https://api.flyghuri.com/api/v1/currency/rate',
    'count': len(currencies),
    'note': 'Agency signup "Currency" select lists these; BDT auto-selected on load; currency_rate is against BDT (1.00).',
    'items': currencies,
}, indent=2))

# ---------- 2. form fields ----------
def pick(controls, ids):
    out = []
    for i in ids:
        m = [c for c in controls if c['id'] == i]
        if m:
            c = m[0]
            out.append({'id': c['id'], 'type': c['type'], 'label': c['label'], 'placeholder': c['placeholder'] or None,
                        'name_attr': c['name'] or None, 'maxlength': c['maxlength'] or None, 'accept': c['accept'] or None})
    return out

form_fields = {
  'meta': {
    'source_url': 'https://flyghuri.com/auth/signup',
    'captured_at': signup['meta']['captured_at'],
    'note': 'Inputs have NO name attributes and NO HTML required attr; asterisks are visual only. All validation is JS-side (submit handler). Labels are floating labels (label.absolute + placeholder=" ").',
    'tab_switch': 'Tabs are plain buttons (no role=tab/aria-selected). Switching unmounts the other form: all typed values AND email-verified state are lost.',
    'default_tab': 'Individual, unless ?refcode=<code> is present -> Business (corporate) tab preselected and refcode forwarded into the agency DTO',
    'refcode_probe': refcode,
  },
  'individual': {
    'heading': 'Create your account', 'subheading': 'Join to manage bookings and get faster checkout.',
    'submit_label': 'Create My Account', 'submit_endpoint': 'POST /api/v1/auth/register',
    'fields': [
      {'id': 'firstName', 'type': 'text', 'label': 'First Name', 'required': True,
       'input_filter': "onChange strips chars not in [a-zA-Z\\s'-]", 'rules': ['required: "First name is required"', "regex /^[a-zA-Z\\s'-]+$/ -> 'First name cannot contain special characters'"]},
      {'id': 'lastName', 'type': 'text', 'label': 'Last Name', 'required': True,
       'input_filter': "onChange strips chars not in [a-zA-Z\\s'-]", 'rules': ['required: "Last name is required"', "regex -> 'Last name cannot contain special characters'"]},
      {'id': 'email', 'type': 'email', 'label': 'Email Address', 'required': True,
       'inline_action': 'Verify', 'rules': ['required: "Email is required"', "regex /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/ -> 'Enter a valid email address'", 'must be verified -> "Please verify your email address"'],
       'notes': 'Verify button disabled while email empty or request in flight (label swaps to "Sending..."). On success swaps to green "Verified" pill; editing the email resets verified state.'},
      {'id': None, 'type': 'tel-like text', 'label': None, 'required': True,
       'component': 'PhoneInput: [flag + dial-code button] | [digits input]', 'default_country': '+880 (BD, flag)', 'placeholder': '"{min} digits" for selected country (BD: "10 digits")',
       'rules': ['required: "Phone number is required"', 'digits-only; strips leading 0 for BD; truncates at country max length', 'length check by ISO -> "Must be 10 digits for Bangladesh" (or "Must be 7–15 digits for X")'],
       'dropdown': 'searchable portal (search by name or dial code), 197 countries, 220px min width'},
      {'id': 'password', 'type': 'password', 'label': 'Create Password', 'required': True,
       'inline_actions': ['eye toggle', 'Auto Generate'],
       'rules': ['required: "Password is required"', 'min 8 -> "Password must be at least 8 characters"', 'regex /(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])/ -> "Must contain uppercase, lowercase, number, and special character"'],
       'auto_generate': 'client-side Math.random(); exactly 12 chars: 1 upper + 1 lower + 1 digit + 1 of @$!%*?&, remainder from full set, shuffled; fills BOTH password and confirm; reveals both fields as plaintext; clears password errors'},
      {'id': 'confirmPassword', 'type': 'password', 'label': 'Confirm Password', 'required': True,
       'inline_actions': ['eye toggle'],
       'rules': ['required: "Please confirm your password"', 'mismatch: "Passwords do not match"'],
       'helper': 'Static (always visible unless this field has an error): green check + "Must be at least 8 characters with uppercase, lowercase, number & special character" (10px, gray-500)'},
    ],
    'strength_meter': 'NONE - only the static helper line + error text. No zxcvbn/entropy meter.',
    'legal_text': 'NONE inside the signup card (no terms/privacy checkbox or links); only "Already have an account? Sign In".',
    'trust_row': ['Secure Encryption', 'Instant Confirmation', '24/7 Support'],
    'observed_errors': {'empty_submit': s['individual_empty_errors'], 'invalid_submit': s['individual_invalid_errors'], 'after_email_verified': s['individual_post_verify_errors']},
    'observed_auto_generate': s['auto_generate'],
    'social_login': 'none on signup page',
  },
  'business': {
    'wizard_steps': ['User Information', 'Company Information', 'Upload Documents', 'Review'],
    'progress_ui': 'numbered circles + connector line; labels under circles (8px mobile / 10px desktop); header "User Information" etc.',
    'step_1_user_information': {
      'fields': [
        {'id': 'firstName', 'type': 'text', 'label': 'First Name *', 'required': True, 'rules': 'same as individual (required + letters/special chars check)'},
        {'id': 'lastName', 'type': 'text', 'label': 'Last Name *', 'required': True, 'rules': 'same'},
        {'id': 'userEmail', 'type': 'email', 'label': 'Email Address *', 'required': True, 'inline_action': 'Verify', 'rules': 'same as individual; must be verified'},
        {'id': None, 'type': 'phone', 'label': None, 'required': True, 'rules': 'same phone component'},
        {'id': 'password', 'type': 'password', 'label': 'Create Password *', 'required': True, 'inline_actions': ['eye']},
        {'id': 'confirmPassword', 'type': 'password', 'label': 'Confirm Password *', 'required': True, 'inline_actions': ['eye'], 'helper': 'same static password hint'},
      ],
      'actions': ['Continue'], 'back_button': False,
      'observed_errors_empty': s['business_step1_empty_errors'],
    },
    'step_2_company_information': {
      'fields': [
        {'id': 'agencyName', 'type': 'text', 'label': 'Agency Name *', 'required': True, 'rules': ['required: "Agency name is required"']},
        {'id': 'agencyEmail', 'type': 'email', 'label': 'Agency Email', 'required': False, 'rules': 'none observed (no format check in agency validator)'},
        {'id': None, 'type': 'phone', 'label': None, 'required': False, 'note': 'agency phone; separate dial code (default +880); no validation message wired in agency validator'},
        {'id': 'iataNumber', 'type': 'text', 'label': 'IATA Number', 'required': False, 'rules': 'free text, no mask/validation'},
        {'id': 'currency', 'type': 'searchable select', 'label': 'Currency', 'required': False, 'options_source': 'GET /currency/rate', 'options': ['BHD - Bahraini Dinar', 'INR - Indian Rupee', 'AED - UAE Dirham', 'USD - United States Dollar', 'BDT - Bangladeshi Taka'], 'default': 'BDT (auto-selected when list loads)', 'searchable': True, 'show_flag_icon': True},
        {'id': 'country', 'type': 'searchable select', 'label': 'Country', 'required': False, 'options_source': 'GET /country (197)', 'searchable': True, 'show_flag_icon': True, 'on_change': 'clears city and fetches /city?country_id=<id>'},
        {'id': 'city', 'type': 'searchable select', 'label': 'City', 'required': False, 'options_source': 'GET /city?country_id=<id>', 'disabled_until_country': True},
        {'id': 'address', 'type': 'text', 'label': 'Address', 'required': False},
        {'id': None, 'type': 'file upload', 'label': 'Agency Logo', 'required': False, 'accept': 'image/*', 'preview': '40x40 thumbnail next to field; not required'},
      ],
      'actions': ['Back', 'Continue'],
      'observed_errors_empty': 'on Continue with empty company step only "Agency name is required" is shown (other fields optional; no format validation)',
      'observed_country_dropdown': s.get('country_dropdown'),
    },
    'step_3_upload_documents': {
      'fields': [
        {'label': 'NID Copy', 'required': True, 'accept': 'image/*,.pdf', 'error': '"NID copy is required"'},
        {'label': 'Trade License Copy', 'required': True, 'accept': 'image/*,.pdf', 'error': '"Trade license copy is required"'},
        {'label': 'Civil Aviation Certificate', 'required': False, 'accept': 'image/*,.pdf'},
        {'label': 'TIN Certificate', 'required': False, 'accept': 'image/*,.pdf'},
        {'label': 'Incorporation Certificate', 'required': False, 'accept': 'image/*,.pdf'},
      ],
      'upload_ui': 'dashed 38px dropzone with cloud icon + floating label; click or drag-drop; shows "Uploading..." then filename; each file POSTs to /api/v1/uploads/file (FormData "file")',
      'note': 'no maxSizeKB / MIME validation configured on these fields in the signup wizard',
      'observed_errors_empty': s['business_step2_empty_errors'],
    },
    'step_4_review': {
      'sections': ['User Information', 'Company Information', 'Uploaded Documents'],
      'each_has_edit_button': True,
      'note_text': 'Please review your information carefully. Use "Edit" on any section to make changes before submitting.',
      'actions': ['Back', 'Register Agency'],
      'confirm_dialog': {'title': 'Submit Agency Registration?', 'message': 'Please make sure all the information you provided is correct. You can still go back and edit before confirming.', 'confirm': 'Yes, Submit', 'cancel': 'Review Again', 'type': 'info (blue)'},
      'submit_endpoint': 'POST /api/v1/auth/agency-register',
      'success_behaviour': '"success"===response.status -> toast (response.message || "Agency registration submitted successfully!") + router.push("/auth/login")',
      'observed_review_text': s.get('review_text'),
    },
    'labels_note': 'Business variants render asterisks in labels ("First Name *"), individual tab labels do not.',
  },
}
(D / 'form_fields.json').write_text(json.dumps(form_fields, indent=2, ensure_ascii=False))

# ---------- 3. login / forgot / reset fields ----------
def slim(controls, keep=('input', 'checkbox')):
    return [{'id': c['id'] or None, 'type': c['type'], 'label': c['label'] or None, 'text': c['text'] or None, 'placeholder': c['placeholder'] or None, 'autocomplete': c['autocomplete'] or None, 'checked': c.get('checked')} for c in controls if c['tag'] in keep or c['tag'] == 'button' and c['text']]

login_forms = {
  'meta': {'captured_at': login['meta']['captured_at'], 'note': 'All POSTs intercepted and mocked; no credential was submitted to the live API.'},
  'login': {
    'url': '/auth/login', 'heading': 'Welcome back', 'subheading': 'Sign in to continue your journey',
    'fields': [
      {'id': 'email', 'type': 'email', 'label': 'Email Address', 'autocomplete_attr': 'new-password', 'rules': ['"Email is required"', '"Enter a valid email address"']},
      {'id': 'password', 'type': 'password', 'label': 'Password', 'inline_actions': ['eye toggle'], 'rules': ['"Password is required"']},
      {'type': 'checkbox', 'label': 'Remember me', 'id': None, 'name': None, 'default': 'unchecked', 'sent_as': 'rememberMe (boolean) in POST /auth/login body'},
    ],
    'buttons': ['Sign In (submit, "Signing in..." while loading)', 'Continue with Google'],
    'links': ['Forgot password? -> /auth/forgot-password', 'Create a new travel profile -> /auth/signup'],
    'legal': '"By continuing, you agree to our Terms and Privacy." (10px uppercase, gray-400); links to /terms-and-conditions (single link, new tab)',
    'divider': 'OR',
    'error_ui': 'red-50 box above form, text-xs red-600: joins data.errors object values with newline, else data.message, else "An error occurred. Please try again."',
    'observed_errors_empty': login['steps']['login_empty_errors'],
    'observed_errors_invalid_email': login['steps']['login_invalid_email_errors'],
    'post_success': 'sessionStorage.setItem("show_promo_popup","1") then router.replace("/")',
  },
  'login_2fa': {
    'trigger': 'HTTP 201 response from POST /auth/login (not 200) -> open 6-digit OTP modal; code 201 is checked on the unwrapped response body',
    'modal': {'title': 'Verify your email', 'subtitle': "We've sent a 6-digit code to {email}", 'inputs': '6 x text input, inputMode numeric, each maxLength 6, 44x52px, auto-advance, paste splits 6 digits, Enter submits, Backspace moves back',
              'checkbox': 'Do not ask for OTP for the next 12 hours (default unchecked) -> sent as remember_device:false', 'button': 'Verify & Sign In (disabled until 6 digits; spinner "Verifying...")',
              'resend': 'countdown "Resend in 02:00" then "Resend OTP"; re-calls POST /auth/login with same email/password/rememberMe',
              'error': 'field errors joined; else data.message; else "Invalid OTP. Please try again."; clears inputs and refocuses first box',
              'close': 'X button / backdrop; modal body scroll locked'},
    'submit_endpoint': 'POST /auth/validate-login-otp {email, otp, remember_device}', 'success': 'sets sessionStorage show_promo_popup=1, closes modal, router.replace("/")',
    'observed_modal_state': login['steps']['login_otp_state'],
  },
  'google_oauth': {
    'provider': 'Google Identity Services (accounts.google.com/gsi/client) via @react-oauth/google',
    'client_id': '553745449595-95ab02rtj7hhtb17lpqgk4fkljhnel3b.apps.googleusercontent.com',
    'button': 'Continue with Google (white, 42px, border gray-200, Google G logo from svgrepo CDN) - only on /auth/login, not signup',
    'flow': 'useGoogleLogin default implicit flow -> scope "openid profile email" -> access_token -> POST /auth/google/login {access_token}',
    'one_tap': 'GoogleOneTap auto-prompt on mount -> POST /auth/google/login {id_token}',
    'error_ui': 'inline "Google login popup failed." / "Google One Tap failed." (red text under button); API errors surface via same message helper',
    'errors_logged_to_console': ['Google login failed:', 'One Tap login failed:'],
  },
  'forgot_password': {
    'url': '/auth/forgot-password', 'heading': 'Forgot password?', 'subheading': "Enter your email and we'll send you a reset link",
    'fields': [{'id': 'email', 'type': 'email', 'label': 'Email Address'}],
    'button': 'Send Reset Link (arrow icon)', 'endpoint': 'POST /auth/forgot-password {email}',
    'success_state': {'heading': 'Check your inbox', 'body': "If {email} is registered, you'll receive a password reset link shortly.", 'button': 'Back to Sign In -> /auth/login', 'note': 'anti-enumeration wording; no token/link shown'},
    'error_mapping': 'errors.email || errors.error || message || "Something went wrong. Please try again." (shown under email field)',
    'observed_empty_error': login['steps']['forgot_empty_errors'], 'observed_success_text': login['steps']['forgot_success_text'][:400],
  },
  'reset_password': {
    'url': '/auth/reset-password?token=<token>', 'heading': 'Reset your password', 'subheading': 'Choose a new password for your account',
    'token_source': 'query param "token"; missing token shows inline error box "Invalid or missing reset token. Please request a new link." (link to /auth/forgot-password) and disables submit',
    'fields': [{'id': 'password', 'type': 'password', 'label': 'New Password', 'inline_actions': ['eye']}, {'id': 'confirmPassword', 'type': 'password', 'label': 'Confirm New Password', 'inline_actions': ['eye'], 'helper': 'same static password hint'}],
    'button': 'Reset Password', 'endpoint': 'POST /auth/reset-password {token, password, confirm_password}',
    'success_state': {'heading': 'Password reset successful!', 'body': 'Your password has been updated. You can now sign in with your new password.', 'button': 'Sign In -> /auth/login'},
    'error_mapping': 'errors.token || errors.password || errors.error || message || "Something went wrong. Please try again."',
    'observed_errors': {'empty': login['steps']['reset_empty_errors'], 'invalid': login['steps']['reset_invalid_errors']},
  },
  'notes': {
    'auth_pages_noindex': True,
    'auth_state_redirect': 'If already authenticated, /auth/login, /auth/signup, /auth/forgot-password, /auth/reset-password useEffect redirect to "/".',
    'resend_timers': 'OTP modal: 120s countdown before resend is enabled (both signup-email modal and login-OTP modal).',
  },
}
(D / 'login_forms.json').write_text(json.dumps(login_forms, indent=2, ensure_ascii=False))

print('wrote phone_country_codes.json, currencies.json, form_fields.json, login_forms.json')

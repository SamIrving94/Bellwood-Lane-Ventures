import type { LocalizationResource, Theme } from '@clerk/types';

/**
 * How Clerk's own screens look and what they say: signing in, creating an
 * account, and "Your account". They are the only screens in the app that are
 * not ours, so they are dressed in the app's own colours, sizes and words.
 *
 * Styles are written as objects, not as Tailwind classes. Clerk's stylesheet
 * is outside Tailwind's layers, so its rules beat any class put here: until
 * Dec 2026 `header: 'hidden'` hid nothing, and the page had two headings.
 * Clerk also draws its edges as shadows and holds on to them, so those two
 * need `!important`.
 *
 * Colours are the CSS variables in apps/app/app/styles.css, so light and dark
 * come by themselves. Clerk's buttons have an `--accent` and a `--border` of
 * their own, which are not ours: never use those two on a button.
 */

const TEXT = '1.0625rem';
const SMALL = '0.9375rem';
/** Big enough for a thumb, and the same as the app's own big buttons. */
const TALL = '3rem';
const ROUND = '0.75rem';

const FLAT = { boxShadow: 'none !important' };
const edge = (colour: string) => ({
  border: `1px solid var(--${colour}) !important`,
});

const RING = {
  ...edge('ring'),
  outline: '2px solid var(--ring)',
  outlineOffset: '-1px',
};

const FIELD = {
  ...FLAT,
  ...edge('input'),
  minHeight: TALL,
  borderRadius: ROUND,
  backgroundColor: 'var(--card)',
  color: 'var(--foreground)',
  // 16px or more, or an iPhone zooms in on the box and stays there.
  fontSize: TEXT,
  '&[aria-invalid="true"], &[data-feedback="error"]': edge('bad'),
  '&:focus, &:focus-within, &[data-focus-within="true"]': RING,
};

const MAIN_BUTTON = {
  ...FLAT,
  minHeight: TALL,
  borderRadius: ROUND,
  backgroundColor: 'var(--primary)',
  backgroundImage: 'none',
  color: 'var(--primary-foreground)',
  fontSize: TEXT,
  fontWeight: 600,
  '&::after': { display: 'none' },
  '&:hover': {
    backgroundColor:
      'color-mix(in srgb, var(--primary) 90%, var(--background))',
  },
};

const PLAIN_BUTTON = {
  ...FLAT,
  ...edge('input'),
  minHeight: TALL,
  borderRadius: ROUND,
  backgroundColor: 'var(--card)',
  color: 'var(--foreground)',
  fontSize: TEXT,
  fontWeight: 600,
  '&:hover': { backgroundColor: 'var(--muted)' },
};

const LINK = {
  color: 'var(--link)',
  fontSize: SMALL,
  fontWeight: 600,
  textDecoration: 'none',
  '&:hover': { color: 'var(--link)', textDecoration: 'underline' },
};

/** "Add email address": the same link, with room for a thumb. */
const MORE = {
  ...LINK,
  minHeight: '2.75rem',
  padding: '0 0.5rem 0 0',
  whiteSpace: 'normal',
  textAlign: 'left',
  '& span': { fontSize: 'inherit' },
};

const WRONG = { color: 'var(--bad-ink)', fontSize: SMALL };
const QUIET = { color: 'var(--muted-foreground)', fontSize: SMALL };

const TITLE = {
  fontFamily: 'var(--font-serif)',
  fontSize: '2rem',
  fontWeight: 400,
  lineHeight: 1.16,
  color: 'var(--foreground)',
};

export const variables: Theme['variables'] = {
  colorPrimary: 'var(--primary)',
  colorTextOnPrimaryBackground: 'var(--primary-foreground)',
  colorBackground: 'var(--card)',
  colorText: 'var(--foreground)',
  colorTextSecondary: 'var(--muted-foreground)',
  colorNeutral: 'var(--foreground)',
  colorInputBackground: 'var(--card)',
  colorInputText: 'var(--foreground)',
  colorDanger: 'var(--bad)',
  colorSuccess: 'var(--good)',
  colorWarning: 'var(--warn-ink)',
  fontFamily: 'inherit',
  fontFamilyButtons: 'inherit',
  fontSize: SMALL,
  borderRadius: ROUND,
};

export const elements: Theme['elements'] = {
  headerTitle: TITLE,
  headerSubtitle: {
    color: 'var(--muted-foreground)',
    fontSize: TEXT,
    lineHeight: 1.5,
    '&:empty': { display: 'none' },
  },

  formFieldLabel: { fontSize: SMALL, fontWeight: 500, textAlign: 'left' },
  formFieldInput: {
    ...FIELD,
    '&[type="checkbox"]': {
      flex: 'none',
      width: '1.375rem',
      height: '1.375rem',
      minHeight: 0,
      borderRadius: '0.375rem',
    },
  },
  formFieldAction: LINK,
  formFieldErrorText: WRONG,
  otpCodeFieldErrorText: WRONG,
  formFieldSuccessText: { fontSize: SMALL },
  formFieldInfoText: QUIET,
  formFieldHintText: QUIET,
  otpCodeFieldInputContainer: { width: '100%' },
  otpCodeFieldInputs: { width: '100%', gap: '0.5rem' },
  otpCodeFieldInput: {
    ...FIELD,
    flex: '1 1 0',
    width: 'auto',
    maxWidth: '3.25rem',
    minHeight: '3.5rem',
    fontSize: '1.375rem',
  },

  formButtonPrimary: MAIN_BUTTON,
  // Clerk's own ring is a shadow, and went with the others.
  button: {
    '&:focus-visible': {
      outline: '2px solid var(--ring)',
      outlineOffset: '2px',
    },
  },
  buttonArrowIcon: { display: 'none' },
  socialButtonsBlockButton: PLAIN_BUTTON,
  socialButtonsBlockButtonText: {
    fontSize: TEXT,
    fontWeight: 600,
    whiteSpace: 'normal',
  },
  alternativeMethodsBlockButton: PLAIN_BUTTON,
  dividerLine: { backgroundColor: 'var(--border)' },
  dividerText: QUIET,

  identityPreviewText: { fontSize: TEXT },
  identityPreviewEditButton: { color: 'var(--link)', padding: '0.5rem' },
  formResendCodeLink: {
    ...LINK,
    alignSelf: 'flex-start',
    minHeight: '2.75rem',
    // Counting down the seconds: to be read, not pressed.
    '&:disabled': { opacity: 1, color: 'var(--muted-foreground)' },
  },
  backLink: LINK,
  footerActionLink: LINK,
  footerActionText: QUIET,
  alertText: { fontSize: SMALL },

  // Clerk puts orange stripes across its footer while it is in development
  // mode. The words stay, because they are true (docs/MARKETING-ACCESS.md).
  footer: {
    display: 'flex',
    background: 'transparent',
    '& > div': { padding: '1rem 0' },
    '& > div > div': { background: 'none !important' },
  },
  footerAction: {
    flexWrap: 'wrap',
    justifyContent: 'center',
    margin: 0,
    padding: '0.5rem 0',
  },

  // "Your account". Its two halves are tabs along the top, as on our own
  // pages. Clerk has them down the side, and on a phone behind a menu.
  cardBox: {
    flexDirection: 'column',
    borderRadius: '1.5rem',
    backgroundColor: 'var(--card)',
  },
  navbarMobileMenuRow: { display: 'none !important' },
  navbar: {
    display: 'flex !important',
    width: '100%',
    maxWidth: 'none',
    flex: 'none',
    margin: 0,
    padding: '1.5rem 1.5rem 0',
    background: 'none',
    '& > div': { flex: 'none' },
    // More stripes, and a second copy of the footer.
    '& > div:empty, & > div:has(a)': { display: 'none' },
    '& div:has(> h1)': { padding: '0 3rem 0.75rem 0' },
    '& h1': { ...TITLE, fontSize: '1.625rem' },
    '& h1 + p': { display: 'none' },
  },
  navbarButtons: { flexDirection: 'row', gap: '1.25rem' },
  navbarButton: {
    width: 'auto',
    minHeight: '2.75rem',
    padding: '0 0.25rem',
    borderRadius: 0,
    borderBottom: '3px solid transparent',
    background: 'none !important',
    color: 'var(--muted-foreground)',
    fontSize: TEXT,
    fontWeight: 500,
    '&:hover': { color: 'var(--foreground)' },
    '&.cl-active': {
      borderBottomColor: 'var(--primary)',
      color: 'var(--foreground)',
      fontWeight: 600,
    },
  },
  navbarButtonIcon: { display: 'none' },
  navbarButtonText: { fontSize: 'inherit', fontWeight: 'inherit' },
  scrollBox: { margin: 0, border: 0, borderRadius: 0, ...FLAT },
  // The line under the tabs is the one over the first part.
  pageScrollBox: { padding: '0 1.5rem 1.5rem !important' },
  profilePage: { '& > .cl-header': { display: 'none' } },
  profileSection: { padding: '1.25rem 0' },
  profileSectionTitleText: { fontSize: TEXT, fontWeight: 600 },
  profileSectionItem: {
    minHeight: '2.75rem',
    padding: 0,
    '& p, & span': { fontSize: TEXT },
  },
  profileSectionPrimaryButton: MORE,
  menuButton: MORE,
  menuButtonEllipsis: { minWidth: '2.75rem', minHeight: '2.75rem' },
  menuItem: { minHeight: '2.75rem', fontSize: TEXT },
  badge: {
    ...FLAT,
    ...edge('border'),
    backgroundColor: 'transparent',
    color: 'var(--muted-foreground)',
    fontSize: `${SMALL} !important`,
  },
  actionCard: {
    ...FLAT,
    ...edge('border'),
    borderRadius: ROUND,
    '& .cl-headerTitle': { fontSize: '1.5rem' },
  },
  avatarImageActionsUpload: { ...PLAIN_BUTTON, minHeight: '2.75rem' },
  avatarImageActionsRemove: { minHeight: '2.75rem', fontSize: TEXT },
  formButtonReset: { ...LINK, minHeight: TALL, fontSize: TEXT },
};

/** On a page of ours a box lies on the page. No card, no shadow. */
const LYING_FLAT = {
  rootBox: { width: '100%' },
  cardBox: {
    width: '100%',
    maxWidth: 'none',
    height: 'auto',
    border: 0,
    borderRadius: 0,
    backgroundColor: 'transparent',
    boxShadow: 'none',
    overflow: 'visible',
  },
};

export const accountPage: Theme = {
  elements: {
    ...LYING_FLAT,
    navbar: { padding: 0, '& div:has(> h1)': { display: 'none' } },
    scrollBox: { backgroundColor: 'transparent', overflow: 'visible' },
    pageScrollBox: { padding: '0 !important', overflow: 'visible' },
  },
};

export const onThePage: Theme = {
  elements: {
    ...LYING_FLAT,
    card: {
      gap: '1.75rem',
      margin: 0,
      border: 0,
      borderRadius: 0,
      padding: 0,
      backgroundColor: 'transparent',
      boxShadow: 'none',
      // "Email us", for somebody with no invitation. It has no name.
      '& > div:not(.cl-main) > .cl-button': MAIN_BUTTON,
    },
    header: {
      alignItems: 'flex-start',
      gap: '0.375rem',
      textAlign: 'left',
      '& > div > svg': { display: 'none' },
    },
    identityPreview: { justifyContent: 'flex-start', margin: 0 },
    form: { alignItems: 'stretch' },
    otpCodeField: {
      alignItems: 'stretch',
      '& > div:last-child': { justifyContent: 'flex-start' },
    },
    footer: { marginTop: '1.75rem' },
  },
};

/** Ours are shorter, and say "Sign in" once. The rest are Clerk's own. */
export const localization: LocalizationResource = {
  signIn: {
    start: { title: 'Sign in', subtitle: '' },
    password: { title: 'Enter your password', subtitle: '' },
    emailCode: { title: 'Check your email', subtitle: 'We sent a code to' },
    alternativeMethods: { title: 'Another way to sign in', subtitle: '' },
    forgotPasswordAlternativeMethods: {
      title: 'Forgot your password?',
      blockButton__resetPassword: 'Choose a new one',
      label__alternativeMethods: 'or sign in another way',
    },
    forgotPassword: {
      title: 'Check your email',
      subtitle_email: 'We sent a code to',
    },
    resetPassword: {
      title: 'Choose a new password',
      formButtonPrimary: 'Save and sign in',
    },
  },
  signUp: {
    start: {
      title: 'Create your account',
      subtitle: 'Use the email address you were invited with.',
    },
    emailCode: { title: 'Check your email', subtitle: 'We sent a code to' },
    // What somebody we invited sees: we know their email address already.
    continue: {
      title: 'Create your account',
      subtitle: 'One more step, and you are in.',
    },
    restrictedAccess: {
      title: 'You need an invitation',
      subtitle:
        'Kept is only for our team and the people we invite. If that is you, open the link in the email we sent you.',
      blockButton__emailSupport: 'Email us',
    },
  },
  userProfile: {
    navbar: {
      title: 'Your account',
      description: '',
      account: 'Name and email',
      security: 'Password',
    },
    start: {
      profileSection: { title: 'Your name', primaryButton: 'Change' },
      passwordSection: {
        title: 'Password',
        primaryButton__updatePassword: 'Change',
      },
      activeDevicesSection: { title: 'Where you are signed in' },
    },
    profilePage: { title: 'Your name and picture' },
    emailAddressPage: {
      title: 'Add an email address',
      formHint: 'We will send a code to it, to check that it is yours.',
    },
    passwordPage: {
      title__update: 'Change your password',
      checkboxInfoText__signOutOfOtherSessions:
        'A good idea if somebody may know the old one.',
    },
  },
  formFieldLabel__signOutOfOtherSessions: 'Sign out on my other devices',
  unstable__errors: {
    form_identifier_not_found: 'No account has that email address.',
    form_password_incorrect:
      'That password is not right. Try again, or use another method.',
    form_code_incorrect: 'That code is not right.',
  },
};

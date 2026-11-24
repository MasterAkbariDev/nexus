export type Language = 'en' | 'fa';
export const say = (language: Language, en: string, fa: string) =>
  language === 'fa' ? fa : en;
const terms = {
  DRAFT: ['Draft', 'پیش‌نویس'],
  CONFIRMED: ['Confirmed', 'تأییدشده'],
  FULFILLED: ['Fulfilled', 'تکمیل‌شده'],
  CANCELLED: ['Cancelled', 'لغوشده'],
  NEW: ['New', 'جدید'],
  QUALIFIED: ['Qualified', 'واجد شرایط'],
  PROPOSAL: ['Proposal', 'پیشنهاد'],
  WON: ['Won', 'موفق'],
  LOST: ['Lost', 'ناموفق'],
  CUSTOMER: ['Customer', 'مشتری'],
  ORDER: ['Order', 'سفارش'],
  DEAL: ['Opportunity', 'فرصت فروش'],
  ACCOUNT: ['Account', 'حساب'],
  WORKSPACE: ['Workspace', 'فضای کاری'],
  ADMIN: ['Admin', 'مدیر'],
  EDITOR: ['Editor', 'ویرایشگر'],
  VIEWER: ['Viewer', 'بیننده'],
  ACTIVE: ['Active', 'فعال'],
  PROSPECT: ['Prospect', 'بالقوه'],
  INACTIVE: ['Inactive', 'غیرفعال'],
  CREATED: ['Created', 'ایجاد شد'],
  UPDATED: ['Updated', 'به‌روزرسانی شد'],
  DELETED: ['Deleted', 'حذف شد'],
  MOVED: ['Moved', 'انتقال یافت'],
  NOTE_ADDED: ['Note added', 'یادداشت اضافه شد'],
  INVITED: ['Invited', 'دعوت شد'],
  REVOKED: ['Revoked', 'لغو شد'],
  JOINED: ['Joined', 'پیوست'],
} as const;
export function label(language: Language, value: string) {
  const entry = terms[value as keyof typeof terms];
  return entry ? entry[language === 'fa' ? 1 : 0] : value;
}
const messages = {
  DEMO_LIMIT: [
    'This demo workspace has reached its change limit.',
    'به حداکثر تغییرات این فضای آزمایشی رسیده‌اید.',
  ],
  SAVED: ['Changes saved.', 'تغییرات ذخیره شد.'],
  INVALID: ['Check the required fields.', 'فیلدهای ضروری را بررسی کنید.'],
  FORBIDDEN: [
    'Your role does not allow this change.',
    'نقش شما اجازهٔ این تغییر را ندارد.',
  ],
  MISSING: [
    'This item is no longer available.',
    'این مورد دیگر در دسترس نیست.',
  ],
  CONFLICT: [
    'This item changed. Reload the page and try again.',
    'این مورد تغییر کرده است. صفحه را دوباره بارگیری کنید.',
  ],
  DUPLICATE: [
    'An account with this email already exists.',
    'حسابی با این ایمیل وجود دارد.',
  ],
  CREDENTIALS: [
    'The current password is incorrect.',
    'رمز عبور فعلی صحیح نیست.',
  ],
  LAST_ADMIN: [
    'The workspace must have an active administrator.',
    'فضای کاری به یک مدیر فعال نیاز دارد.',
  ],
  ERROR: [
    'The change could not be saved. Try again.',
    'ذخیره انجام نشد. دوباره تلاش کنید.',
  ],
} as const;
export function feedbackText(language: Language, code: keyof typeof messages) {
  return messages[code][language === 'fa' ? 1 : 0];
}
export function money(language: Language, cents: bigint) {
  const locale = language === 'fa' ? 'fa-IR' : 'en-US';
  const fmt = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
  });
  const fraction = new Intl.NumberFormat(locale, {
    minimumIntegerDigits: 2,
  }).format(cents % 100n);
  return fmt
    .formatToParts(cents / 100n)
    .map((part) => (part.type === 'fraction' ? fraction : part.value))
    .join('');
}
export function date(language: Language, value: Date) {
  return new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR' : 'en-US', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(value);
}
export function number(language: Language, value: number) {
  return new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US').format(
    value,
  );
}

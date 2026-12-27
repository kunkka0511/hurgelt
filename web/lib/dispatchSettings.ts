export const TRACKING_SMS = "Од хүргэлт: таны {code} захиалга бүртгэгдлээ. Хянах: {link}";
export const APPROACH_SMS = "Од хүргэлт: хүргэгч ойртлоо ({code}). Хянах: {link}";

export type DispatchSettings = {
  districts: string[] | null;
  tracking_sms: string;
  approach_sms: string;
  sms_on_approach: boolean;
};

export type Integration = {
  name: string;
  state: "connected" | "configured" | "test" | "missing" | "unavailable";
  detail?: string;
};

export function formatSms(template: string, code: string, link: string): string {
  return template.replace(/\{(code|link)\}/g, (_, key) => key === "code" ? code : link);
}

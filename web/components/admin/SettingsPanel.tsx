"use client";

import { useState } from "react";
import { formatSms, type DispatchSettings, type Integration } from "@/lib/dispatchSettings";
import { authedFetch, errorText } from "@/lib/supabase";
import { UB_DISTRICTS } from "@/lib/ub";

const STATE_LABEL: Record<Integration["state"], string> = {
  connected: "Холбогдсон", configured: "Тохируулсан", test: "Туршилтын горим", missing: "Тохируулаагүй", unavailable: "Шалгах шаардлагатай",
};

type Props = {
  settings: DispatchSettings;
  integrations: Integration[];
  realtime: Integration["state"];
  onSaved: (settings: DispatchSettings) => void;
  onRefresh: () => void;
  preview?: boolean;
};

export default function SettingsPanel({ settings, integrations, realtime, onSaved, onRefresh, preview = false }: Props) {
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const toggleDistrict = (district: string) => setDraft((value) => {
    const selected = value.districts ?? [];
    return { ...value, districts: selected.includes(district) ? selected.filter((name) => name !== district) : [...selected, district] };
  });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (preview) {
      onSaved(draft);
      setMessage({ ok: true, text: "Жишээ тохиргоо энэ хуудсанд шинэчлэгдлээ." });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const response = await authedFetch("/api/admin/settings", draft, "PUT");
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setDraft(body.settings);
      onSaved(body.settings);
      setMessage({ ok: true, text: "Тохиргоо хадгалагдлаа." });
    } catch (error) {
      setMessage({ ok: false, text: errorText(error) });
    } finally {
      setSaving(false);
    }
  };

  const previewLink = `${integrations.find((item) => item.name === "Хянах холбоос")?.detail ?? "https://example.mn"}/t/жишээ`;

  return (
    <section className="admin-overview" aria-labelledby="settings-heading">
      <div className="admin-overview-head"><h1 id="settings-heading">Тохиргоо</h1>{!preview && <button className="btn btn-outline sm" onClick={onRefresh}>Холболтыг шинэчлэх</button>}</div>
      <div className="card">
        <h2>Үйлчилгээний төлөв</h2>
        <dl className="admin-integrations">
          {[...integrations, { name: "Байршлын шууд шинэчлэлт", state: realtime }].map((integration) => (
            <div key={integration.name}>
              <dt>{integration.name}{"detail" in integration && integration.detail && <small>{integration.detail}</small>}</dt>
              <dd data-state={integration.state}>{STATE_LABEL[integration.state]}</dd>
            </div>
          ))}
        </dl>
      </div>
      <form className="card admin-settings-form" onSubmit={save}>
        <fieldset disabled={saving}>
          <legend>Хүргэлтийн бүс</legend>
          <label className="check"><input type="checkbox" checked={draft.districts === null} onChange={(event) => setDraft({ ...draft, districts: event.target.checked ? null : UB_DISTRICTS.map(({ name }) => name) })} />Дүүргээр хязгаарлахгүй</label>
          {draft.districts !== null && <div className="admin-districts">{UB_DISTRICTS.map(({ name }) => (
            <label className="check" key={name}><input type="checkbox" checked={draft.districts?.includes(name) ?? false} onChange={() => toggleDistrict(name)} />{name}</label>
          ))}</div>}
          <p className="small muted">Хязгаарлалт нь шинэ захиалга болон захиалгын дүүрэг солиход үйлчилнэ.</p>
        </fieldset>
        <fieldset disabled={saving}>
          <legend>SMS загвар</legend>
          <p className="small muted"><code>{"{code}"}</code> нь захиалгын код, <code>{"{link}"}</code> нь хянах холбоос болно.</p>
          <label className="field">Захиалгын хянах холбоос<textarea rows={3} maxLength={400} required value={draft.tracking_sms} onChange={(event) => setDraft({ ...draft, tracking_sms: event.target.value })} /></label>
          <p className="admin-sms-preview">{formatSms(draft.tracking_sms, "ZM-2489ABC", previewLink)}</p>
          <label className="check"><input type="checkbox" checked={draft.sms_on_approach} onChange={(event) => setDraft({ ...draft, sms_on_approach: event.target.checked })} />Push хүрээгүй үед «Хүргэгч ойртлоо» SMS илгээх</label>
          <label className="field">Хүргэгч ойртсон мэдэгдэл<textarea rows={3} maxLength={400} required value={draft.approach_sms} onChange={(event) => setDraft({ ...draft, approach_sms: event.target.value })} /></label>
          <p className="admin-sms-preview">{formatSms(draft.approach_sms, "ZM-2489ABC", previewLink)}</p>
        </fieldset>
        {message && <div className={`notice ${message.ok ? "ok" : "err"}`} role={message.ok ? "status" : "alert"}>{message.text}</div>}
        <button className="btn btn-brand" disabled={saving}>{saving ? "Хадгалж байна…" : "Тохиргоо хадгалах"}</button>
      </form>
    </section>
  );
}

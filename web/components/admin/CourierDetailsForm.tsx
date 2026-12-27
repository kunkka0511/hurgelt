"use client";

import { useState } from "react";
import { normalizePhone } from "@/lib/phone";
import { errorText, supabase } from "@/lib/supabase";
import type { Profile } from "@/lib/useStaff";

export default function CourierDetailsForm({ courier, onSaved, onCancel }: { courier: Profile; onSaved: (name: string) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState({ full_name: courier.full_name, phone: courier.phone ?? "", vehicle: courier.vehicle ?? "", plate: courier.plate ?? "" });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = draft.full_name.trim();
    const phone = draft.phone.trim() && normalizePhone(draft.phone);
    if (!name || (draft.phone.trim() && !phone)) {
      setError("Нэр болон 8 оронтой утасны дугаараа шалгана уу.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { data, error } = await supabase().from("profiles").update({
        full_name: name, phone: phone || null, vehicle: draft.vehicle.trim() || null, plate: draft.plate.trim().toUpperCase() || null,
      }).eq("id", courier.id).eq("role", "courier").select("id").single();
      if (error || !data) throw error ?? new Error("Хүргэгч олдсонгүй.");
      onSaved(name);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card" onSubmit={save}>
      <h2>Хүргэгчийн мэдээлэл засах</h2>
      <div className="grid2">
        <label className="field">Нэр<input required value={draft.full_name} onChange={(event) => setDraft({ ...draft, full_name: event.target.value })} /></label>
        <label className="field">Утас<input type="tel" value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} /></label>
        <label className="field">Машин<input value={draft.vehicle} onChange={(event) => setDraft({ ...draft, vehicle: event.target.value })} /></label>
        <label className="field">Улсын дугаар<input value={draft.plate} onChange={(event) => setDraft({ ...draft, plate: event.target.value })} /></label>
      </div>
      {error && <div className="notice err" role="alert">{error}</div>}
      <div className="row gap wrap"><button className="btn btn-brand" disabled={saving}>{saving ? "Хадгалж байна…" : "Хадгалах"}</button><button type="button" className="btn btn-outline" disabled={saving} onClick={onCancel}>Болих</button></div>
    </form>
  );
}

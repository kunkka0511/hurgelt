import * as ImagePicker from "expo-image-picker";
import { useRef, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import SignatureScreen, { type SignatureViewRef } from "react-native-signature-canvas";
import { type Order, mnt } from "./status";
import { notifyStep, errorText, supabase } from "./supabase";
import { C, ui } from "./ui";

type Props = { order: Order; onClose: () => void; onDone: () => void };

function base64ToBytes(b64: string): Uint8Array {
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Хүлээлгэн өгөх: зураг, гарын үсэг, бэлэн мөнгө */
export default function DeliverySheet({ order, onClose, onDone }: Props) {
  const cashDue = Number(order.cash_due) > 0;
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [signing, setSigning] = useState(false);
  const [recipient, setRecipient] = useState(order.customer_name);
  const [cash, setCash] = useState(cashDue);
  const [cashAmount, setCashAmount] = useState(String(order.cash_due ?? 0));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sigRef = useRef<SignatureViewRef>(null);

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setErr("Камерын зөвшөөрөл өгнө үү");
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.6, allowsEditing: false });
    if (!res.canceled && res.assets[0]) setPhotoUri(res.assets[0].uri);
  };

  const submit = async () => {
    setErr(null);
    if (!photoUri && !signature) return setErr("Зургийг нь авах эсвэл гарын үсэг зуруулна уу");
    if (cashDue && !cash && !note.trim()) return setErr("Бэлэн мөнгө аваагүй шалтгаанаа бичнэ үү");
    setBusy(true);
    try {
      const ts = Date.now();
      let photoPath = "";
      let sigPath = "";
      if (photoUri) {
        const buf = await (await fetch(photoUri)).arrayBuffer();
        photoPath = `${order.id}/photo-${ts}.jpg`;
        const { error } = await supabase.storage.from("proofs").upload(photoPath, buf, { contentType: "image/jpeg" });
        if (error) throw error;
      }
      if (signature) {
        sigPath = `${order.id}/signature-${ts}.png`;
        const bytes = base64ToBytes(signature.replace(/^data:image\/\w+;base64,/, ""));
        const { error } = await supabase.storage.from("proofs").upload(sigPath, bytes, { contentType: "image/png" });
        if (error) throw error;
      }
      const { error } = await supabase.rpc("complete_delivery", {
        p_order: order.id,
        p_photo_path: photoPath,
        p_signature_path: sigPath,
        p_recipient_name: recipient.trim() || null,
        p_cash_collected: cash,
        p_cash_amount: cash ? Number(cashAmount.replace(/\D/g, "")) || 0 : null,
        p_cash_note: note.trim() || null,
      });
      if (error) throw error;
      notifyStep([order.id]);
      onDone();
    } catch (e) {
      setErr(errorText(e));
    }
    setBusy(false);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled" scrollEnabled={!signing}>
        <View style={s.head}>
          <Text style={s.title}>Хүлээлгэн өгөх · {order.code}</Text>
          <Pressable onPress={onClose} hitSlop={12}><Text style={{ fontSize: 22 }}>✕</Text></Pressable>
        </View>

        <Pressable style={s.photo} onPress={takePhoto}>
          {photoUri ? <Image source={{ uri: photoUri }} style={s.photoImg} /> : <Text style={s.photoText}>📷 Зураг авах</Text>}
        </Pressable>

        <View style={{ gap: 6 }}>
          <View style={s.row}>
            <Text style={ui.label}>Гарын үсэг</Text>
            {signature && <Pressable onPress={() => { setSignature(null); sigRef.current?.clearSignature(); }}><Text style={s.link}>Арилгах</Text></Pressable>}
          </View>
          <View style={s.sig}>
            <SignatureScreen
              ref={sigRef}
              onOK={(img) => setSignature(img)}
              onEnd={() => sigRef.current?.readSignature()}
              onBegin={() => setSigning(true)}
              onEmpty={() => setSignature(null)}
              webStyle={`.m-signature-pad{box-shadow:none;border:0;margin:0}.m-signature-pad--footer{display:none}body,html{height:100%}`}
              autoClear={false}
              imageType="image/png"
              descriptionText=""
            />
          </View>
        </View>

        <Text style={ui.label}>Хүлээн авсан хүн</Text>
        <TextInput style={ui.input} value={recipient} onChangeText={setRecipient} onFocus={() => setSigning(false)} />

        {cashDue && (
          <View style={s.cash}>
            <View style={s.row}>
              <Text style={{ fontWeight: "700", flex: 1 }}>Бэлэн мөнгө авсан ({mnt(order.cash_due)})</Text>
              <Switch value={cash} onValueChange={setCash} trackColor={{ true: C.ok }} />
            </View>
            {cash && (
              <>
                <Text style={ui.label}>Авсан дүн (₮)</Text>
                <TextInput style={ui.input} value={cashAmount} onChangeText={setCashAmount} keyboardType="number-pad" onFocus={() => setSigning(false)} />
              </>
            )}
          </View>
        )}

        <Text style={ui.label}>Тэмдэглэл{cashDue && !cash ? " (заавал)" : ""}</Text>
        <TextInput
          style={ui.input}
          value={note}
          onChangeText={setNote}
          onFocus={() => setSigning(false)}
          placeholder={cashDue && !cash ? "Жишээ: дансаар шилжүүлсэн" : "Нэмэлт тэмдэглэл"}
        />

        {err && <Text style={ui.err}>{err}</Text>}
        <Pressable style={[ui.btn, { backgroundColor: C.ok }, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={ui.btnText}>✓ Хүргэлт баталгаажуулах</Text>}
        </Pressable>
      </ScrollView>
    </Modal>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 16, gap: 12, paddingBottom: 40 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 18, fontWeight: "800" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  link: { color: "#c2410c", fontWeight: "600" },
  photo: { height: 160, borderWidth: 2, borderStyle: "dashed", borderColor: C.line, borderRadius: 14, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  photoImg: { width: "100%", height: "100%" },
  photoText: { fontWeight: "700", color: C.muted },
  sig: { height: 180, borderWidth: 1.5, borderColor: C.line, borderRadius: 12, overflow: "hidden", backgroundColor: "#fafafa" },
  cash: { backgroundColor: "#fefce8", borderColor: "#fde68a", borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
});

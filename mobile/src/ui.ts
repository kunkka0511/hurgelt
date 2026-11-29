import { StyleSheet } from "react-native";

export const C = {
  bg: "#f3f5f8",
  ink: "#14213d",
  muted: "#5b6475",
  line: "#dfe3ea",
  brand: "#f26a1b",
  brandSoft: "#fde8db",
  brandInk: "#b8460a",
  ok: "#1f9d55",
  err: "#d64545",
};

export const ui = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    gap: 10,
    shadowColor: "#0f172a",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  label: { fontSize: 13, fontWeight: "600", color: "#334155" },
  input: {
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
    fontSize: 16,
    color: C.ink,
    backgroundColor: "#fff",
  },
  btn: {
    minHeight: 50,
    borderRadius: 12,
    backgroundColor: C.ink,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  btnOutline: { backgroundColor: "#fff", borderWidth: 1.5, borderColor: C.line },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  btnTextDark: { color: C.ink, fontWeight: "700", fontSize: 15 },
  err: { color: "#7f1d1d", backgroundColor: "#fee2e2", padding: 10, borderRadius: 10 },
  muted: { color: C.muted, fontSize: 13 },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  chipText: { color: "#fff", fontSize: 12, fontWeight: "700" },
});

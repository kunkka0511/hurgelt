// Ажиллуулах: npx tsx lib/landmarks.check.ts
import assert from "node:assert";
import { LANDMARKS, passingLandmark } from "./landmarks";

for (const l of LANDMARKS) assert.equal(passingLandmark(l)?.id, l.id);
assert.equal(passingLandmark({ lat: 47.86689, lng: 106.78676 })?.id, "yaarmag", "Яармагийн дэнж");
assert.equal(passingLandmark({ lat: 47.87419, lng: 106.83804 })?.id, "yaarmag", "Яармаг Номин");
assert.equal(passingLandmark({ lat: 47.84291, lng: 106.76527 }), null, "Нисэх буудал Яармаг биш");
assert.equal(passingLandmark({ lat: 47.896, lng: 106.87 }), null, "Төв рүү орох зам");
console.log("landmarks ok");

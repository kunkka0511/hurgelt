# Од хүргэлт — зураг ба Lottie хөдөлгөөнт зургийн заавар

Апп нь эдгээр файлыг **автоматаар** ашиглана. Файлыг зөв нэрээр нь хавтсанд хийхэд л хангалттай; код өөрчлөх шаардлагагүй. Файл байхгүй үед брэндийн өнгөөр зурсан орлуулагч зураг харагдана.

| Хаана | Хавтас |
|---|---|
| 3D зураг (PNG) | `web/public/illustrations/` |
| Lottie хөдөлгөөн | `web/public/lottie/` |

Машинтай дүрслэлд Odexpress компанийн ОД логог лавлах зураг болгон ашиглана. [Брэндийн заавар](BRAND-BOOK.md) болон [үүсгэхэд ашигласан эцсийн prompt](ASSET-GENERATION.md)-ыг үзнэ үү.

---

## 1. 3D зураг: ChatGPT-ээр зуруулах

### Хэрхэн зуруулах вэ
1. ChatGPT-д (GPT-4o / image) доорх **«Загварын суурь»**-ыг эхлээд нэг удаа илгээнэ.
2. Дараа нь зураг бүрийн prompt-ыг нэг нэгээр нь илгээнэ.
3. Эхний зураг таалагдвал түүнийгээ ChatGPT-д буцааж оруулаад «**Keep exactly this style, lighting and colors**» гэж нэмбэл бүх зураг нэг цуврал шиг гарна.
4. **Transparent background** (тунгалаг дэвсгэр) PNG-ээр татна. Хэрэв цагаан дэвсгэртэй гарвал «Make the background transparent» гэж дахин хэлнэ.
5. Файлын нэрийг яг доорх шиг өгч `web/public/illustrations/`-д хийнэ.

Prompt-ууд англиар бичигдсэн, учир нь зураг үүсгэгч англиар илүү нарийн ойлгодог.

### Загварын суурь (эхэнд нэг удаа илгээнэ)

```
I'm making a set of 3D illustrations for a delivery-tracking app called "Од хүргэлт" in Mongolia.
Style for EVERY image in this set:
- Soft 3D clay / toy render, rounded friendly shapes, matte materials, subtle bevels
- Soft studio lighting from the top-left, gentle contact shadow under the object
- 3/4 isometric view, object centered with generous padding
- Brand colors: vivid orange #F26A1B, deep navy #14213D, white, light grey #DFE3EA,
  natural kraft-cardboard brown for boxes. No other strong colors.
- A subtle Mongolian touch where it fits: the traditional Mongolian endless-knot (ulzii)
  ornament or cloud-scroll pattern as a small detail (tape, stripe, badge), never covering
  the whole object. Modern and clean, not folkloric, no costumes.
- Transparent background, PNG, 1024x1024
- No captions, extra lettering or watermarks. For vehicles, use the supplied ОД logo only.
Reply "OK" and wait for my first object.
```

### Зураг бүрийн prompt

| Файлын нэр | Хаана харагдана |
|---|---|
| `truck.png` | Нүүр хуудасны улбар хэсэг, хянах хуудас (замд явж байхад) |
| `box.png` | Хянах хуудасны бараан хэсэг, «Кодоор хянах» хавтан, жагсаалт |
| `phone-track.png` | «Утсаар хайх» хавтан |
| `courier.png` | Хүргэгчийн апп, нэвтрэх дэлгэц (дараа ашиглана) |
| `delivered.png` | «Хүргэгдлээ!» хүргэгдсэн төлөв |
| `empty.png` | Захиалга олдсонгүй, хоосон жагсаалт |
| `hero.png` | Танилцуулга / onboarding (дараа ашиглана) |
| `hero-winter.png` | Өвлийн улиралд солих баннер (сонголттой) |

**truck.png**
```
A small modern delivery van, white body with a bold orange #F26A1B front cabin and an orange
side stripe made of a simple Mongolian cloud-scroll ornament ending in a check mark, dark navy
#14213D wheels, a light dusting of snow on the roof. Slightly cute proportions, facing 3/4 to
the right. Same style as the set.
```

**box.png**
```
A closed kraft-cardboard shipping box with orange #F26A1B packing tape across the top; the tape
has a small repeating Mongolian endless-knot (ulzii) pattern printed in navy. A small white
shipping label with simple grey lines (no readable text) on the front side. Slight 3/4 view,
lid edges crisp. Same style as the set.
```

**phone-track.png**
```
A dark navy #14213D smartphone standing slightly tilted, its screen showing a simplified light
grey map with a curvy dark route line and a glowing orange #F26A1B location pin at the end.
Same style as the set.
```

**courier.png**
```
A friendly Mongolian delivery courier character, gender-neutral, rosy cheeks from the cold,
wearing a warm orange #F26A1B winter jacket with a fur-trimmed hood down and a navy #14213D
knit hat, holding a kraft cardboard box with orange ulzii-pattern tape, waving slightly.
Toy-like proportions (big head, small body), warm smile. Full body. Same style as the set.
```

**delivered.png**
```
An open kraft-cardboard box with a big glossy green (#1F9D55) circular badge with a white check
mark floating just above it, a light-blue silk khadag (ceremonial scarf) draped gently over the
box edge, a few small orange confetti pieces around. Celebratory but clean. Same style as the set.
```

**empty.png**
```
An empty open kraft-cardboard box tipped slightly on its side, a tiny navy magnifying glass
leaning against it. Calm, slightly desaturated. Same style as the set.
```

**hero.png** (өргөн хэмжээтэй: 1536×1024)
```
Wide scene, 1536x1024: a winding white road with dashed lines curving from a few white gers and
soft green rolling steppe hills into a small, simplified toy Ulaanbaatar skyline with Bogd Khan
mountain behind it. The orange-and-white delivery van from the set drives along the road toward a
large orange #F26A1B location pin standing at the end of the road. Clear deep-blue "eternal sky"
gradient feel in the lighting. Toy-world diorama look, soft shadows. Background: transparent.
```

**hero-winter.png** (өргөн хэмжээтэй: 1536×1024, сонголттой)
```
The same scene as hero.png but in a Mongolian winter: snow-covered hills and gers with thin
smoke from their chimneys, frosty trees, the van with snow on its roof and soft headlights on,
cold pale-blue morning light. Background: transparent.
```

### Шалгах зүйлс
- Ирмэг нь цэвэрхэн тасарсан, тунгалаг дэвсгэртэй эсэх
- Зураг дээр үсэг, лого гараагүй эсэх (гарвал «remove all text» гэж засуулна)
- Файлын хэмжээ 300 KB-аас бага байвал апп хурдан ачаална. https://squoosh.app дээр WebP/PNG болгож шахаж болно; нэр нь `.png` хэвээр байх ёстой.

---

## 2. Lottie хөдөлгөөнт зураг

Хоёр арга бий: LottieFiles.com-оос бэлэн хөдөлгөөн авч өнгийг нь солих, эсвэл доор байгаа prompt-оор ChatGPT-ээр Lottie JSON код бичүүлэх.

### Алхам
1. https://lottiefiles.com/free-animations руу орж доорх түлхүүр үгээр хайна.
2. Таалагдсан хөдөлгөөн дээр **Edit** → **Colors**: үндсэн өнгийг `#F26A1B` (улбар), бараан өнгийг `#14213D` болгож солино.
3. **Download → dotLottie (.lottie)** сонгоно (.json ч болно).
4. Доорх нэрээр `web/public/lottie/`-д хийнэ.
5. Лицензийг шалгана: LottieFiles-ийн «Free» хөдөлгөөнийг арилжааны аппад ашиглаж болдог (Lottie Simple License). Зохиогчийн нэрийг README-д тэмдэглэж авбал сайн.

| Файлын нэр | Хаана тоглоно | LottieFiles-д хайх үг | Санал |
|---|---|---|---|
| `loading.lottie` | Хянах хуудас ачаалах үед, «Бараагаа савлаж байна» | `package loading`, `box packing` | Хайрцаг үсэрч буй, 2 секунд давтагдах |
| `on-the-way.lottie` | «Замд явж байна»: ирэх цагийн хажууд | `delivery truck`, `delivery van moving` | Машин хажуу тийш явж буй, жижиг |
| `approaching.lottie` | «Ойртож байна» | `location pin pulse`, `map pin bounce` | Байршлын тэмдэг долгионтой |
| `delivered.lottie` | «Хүргэгдлээ!» (нэг л удаа тоглоно) | `success check`, `delivered package` | Ногоон ✓, хурдан (1.5 сек) |
| `empty.lottie` | Хоосон жагсаалт (дараа ашиглана) | `empty box` | Тайван, давталттай |

### Өөр арга: ChatGPT-ээр Lottie JSON код бичүүлэх

ChatGPT Lottie-г зураг хэлбэрээр биш, **код (JSON)** хэлбэрээр бичиж чадна. Энгийн хэлбэртэй хөдөлгөөнд (хайрцаг, тэмдэг, ✓) сайн ажиллана.

1. ChatGPT-д эхлээд **суурь prompt**-ыг илгээнэ.
2. Дараа нь хөдөлгөөн бүрийн prompt-ыг нэг нэгээр илгээнэ.
3. ChatGPT-ийн өгсөн JSON-ыг бүтнээр нь хуулж Notepad-д буулгаад **Save as → All files**, нэрийг `delivered.json` гэх мэтээр, **UTF-8** кодчилолтой хадгална.
4. https://lottiefiles.com/preview дээр файлаа чирж оруулаад тоглож байгааг шалгана.
5. Зөв тоглож байвал `web/public/lottie/`-д хийнэ. `.json` файлыг апп шууд танина.
6. Алдаа гарвал эсвэл хэлбэр нь буруу бол ChatGPT-д «It doesn't play in LottieFiles preview, error: …» эсвэл «the check mark is off-center, fix it» гэж хэлж засуулна.

**Суурь prompt** (эхэнд нэг удаа):
```
You will write Lottie (Bodymovin) animation JSON files for a delivery app.
Rules for EVERY file:
- Valid Lottie JSON, "v": "5.7.4", "w": 200, "h": 200, "fr": 60, "ip": 0
- Only shape layers (ty: 4) and null layers. No images, no text layers, no expressions, no effects.
- Rounded, friendly flat shapes, centered with 20px padding, transparent background.
- Colors as normalized RGB arrays:
  orange [0.949, 0.416, 0.106, 1], navy [0.078, 0.129, 0.239, 1],
  green [0.122, 0.616, 0.333, 1], cardboard [0.906, 0.639, 0.369, 1],
  light grey [0.875, 0.890, 0.918, 1], white [1, 1, 1, 1]
- Smooth easing on every keyframe ("i" and "o" bezier handles), no linear jumps.
- Where a detail fits, use a simple Mongolian motif built from basic shapes
  (a small ger, an endless-knot (ulzii) shape, cloud-scroll curves). Keep it minimal.
- Keep the file under 40 KB. Output ONLY the JSON in one code block, nothing else.
Reply "OK" and wait.
```

**delivered.json** (нэг удаа тоглоно)
```
"delivered": op 90 (1.5 s), plays once. A green circle scales from 0 to 110% then settles
at 100% (frames 0–24). Then a thick white rounded check mark draws itself with a Trim Paths
end 0→100% (frames 20–45). Finally 6 small orange and navy endless-knot (ulzii) shapes
(simplified as small rounded squares rotated 45° with a cross inside) burst outward from the
circle, spin slightly and fade out (frames 40–80).
```

**loading.json** (давтагдана)
```
"loading": op 90, seamless loop. A cardboard box (front face cardboard, top face slightly
lighter, a navy tape stripe) hops up 30px and lands, with squash & stretch on landing.
An ellipse shadow under it shrinks when the box is high and grows when it lands.
```

**on-the-way.json** (давтагдана)
```
"on-the-way": op 60, seamless loop. Side view of a small delivery van: white body,
orange cabin, navy wheels. The body bobs up and down 3px, the wheels rotate,
and three short light-grey speed lines slide from right to left behind the van and fade.
```

**approaching.json** (давтагдана)
```
"approaching": op 90, seamless loop. A small white ger (round wall, cone roof with a navy
roof ring, orange door) sits at the bottom. An orange map pin (teardrop with a white inner dot)
hovers above the ger and bounces gently. Two orange rings expand from the ger's base and fade
out, the second ring starting 30 frames after the first.
```

**empty.json** (давтагдана)
```
"empty": op 120, seamless loop. An open empty cardboard box rocks slowly left and right
(±4 degrees) while a small navy magnifying glass circles above it once per loop.
Calm and slow.
```

### Видео (Sora): танилцуулга, сурталчилгаанд
Апп доторх жижиг хөдөлгөөнд биш, нүүр хуудасны баннер эсвэл Facebook/Instagram-ын сурталчилгаанд тохирно (дэвсгэр нь тунгалаг байж чадахгүй, файл том).
```
6-second video, 3D clay toy-world style, soft studio light. A small white delivery
van with an orange cabin drives along a winding white road with dashed lines through soft
steppe hills, past white gers with smoke rising, into a toy Ulaanbaatar with Bogd Khan mountain
behind, and stops at a big orange map pin in front of an apartment block. A green check badge
pops up and a light-blue khadag ribbon swirls once around it. Camera slowly orbits. Brand
colors: orange #F26A1B, navy #14213D. No text, no logos. Vertical 9:16.
```

### Анхаарах
- Хэрэглэгч утсандаа «хөдөлгөөн багасгах» (reduce motion) тохиргоо асаасан бол апп Lottie-г тоглуулахгүй, оронд нь статик зураг харуулна.
- Нэг файл 150 KB-аас бага байхаар сонгоно; сул интернэттэй үед ч хурдан ачаалагдана.
- Хөдөлгөөн дэлгэц дээр 56–140px хэмжээтэй харагддаг тул нарийн жижиг хэсэггүй, энгийн хөдөлгөөн сонгоно.

---

## 3. Нэмж хийвэл сайн зүйлс

- **Хүргэгчийн жинхэнэ зураг**: одоо хүргэгчийн нэрийн эхний үсэг харагддаг. Хүргэгчийн профайлд зураг нэмбэл хэрэглэгч итгэл төрнө (дараагийн ажил).
- **Өвлийн хувилбар**: Улаанбаатарын өвлийн цастай замтай `hero` зураг. Брэндийг илүү «манайх» болгоно.

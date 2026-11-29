# Хүрлээ — зураг ба Lottie хөдөлгөөнт зургийн заавар

Апп нь эдгээр файлыг **автоматаар** ашиглана. Файлыг зөв нэрээр нь хавтсанд хийхэд л хангалттай; код өөрчлөх шаардлагагүй. Файл байхгүй үед брэндийн өнгөөр зурсан орлуулагч зураг харагдана.

| Хаана | Хавтас |
|---|---|
| 3D зураг (PNG) | `web/public/illustrations/` |
| Lottie хөдөлгөөн | `web/public/lottie/` |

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
I'm making a set of 3D illustrations for a delivery-tracking app called "Хүрлээ" in Mongolia.
Style for EVERY image in this set:
- Soft 3D clay / toy render, rounded friendly shapes, matte materials, subtle bevels
- Soft studio lighting from the top-left, gentle contact shadow under the object
- 3/4 isometric view, object centered with generous padding
- Brand colors: vivid orange #F26A1B, deep navy #14213D, white, light grey #DFE3EA,
  natural kraft-cardboard brown for boxes. No other strong colors.
- Transparent background, PNG, 1024x1024
- No text, no letters, no logos, no watermarks
Reply "OK" and wait for my first object.
```

### Зураг бүрийн prompt

| Файлын нэр | Хаана харагдана |
|---|---|
| `truck.png` | Нүүр хуудасны улбар хэсэг, хянах хуудас (замд явж байхад) |
| `box.png` | Хянах хуудасны бараан хэсэг, «Кодоор хянах» хавтан, жагсаалт |
| `phone-track.png` | «Утсаар хайх» хавтан |
| `courier.png` | Курьерын апп, нэвтрэх дэлгэц (дараа ашиглана) |
| `delivered.png` | «Хүрлээ!» хүргэгдсэн төлөв |
| `empty.png` | Захиалга олдсонгүй, хоосон жагсаалт |
| `hero.png` | Танилцуулга / onboarding (дараа ашиглана) |

**truck.png**
```
A small modern delivery van, white body with a bold orange #F26A1B front cabin and an orange
check-mark stripe on the side, dark navy #14213D wheels. Slightly cute proportions, facing
3/4 to the right. Same style as the set.
```

**box.png**
```
A closed kraft-cardboard shipping box with brown packing tape across the top and a small white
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
A friendly delivery courier character, gender-neutral, wearing an orange #F26A1B jacket and a
navy #14213D cap, holding a kraft cardboard box with both hands, waving slightly. Toy-like
proportions (big head, small body), warm smile. Full body. Same style as the set.
```

**delivered.png**
```
An open kraft-cardboard box with a big glossy green (#1F9D55) circular badge with a white check
mark floating just above it, a few small orange confetti pieces around. Celebratory but clean.
Same style as the set.
```

**empty.png**
```
An empty open kraft-cardboard box tipped slightly on its side, a tiny navy magnifying glass
leaning against it. Calm, slightly desaturated. Same style as the set.
```

**hero.png** (өргөн хэмжээтэй: 1536×1024)
```
Wide scene, 1536x1024: a winding white road with dashed lines curving through soft green rolling
hills with a few round trees and small white boxy buildings. The orange-and-white delivery van
from the set drives along the road toward a large orange #F26A1B location pin standing at the
end of the road. Toy-world diorama look, soft shadows. Background: transparent.
```

### Шалгах зүйлс
- Ирмэг нь цэвэрхэн тасарсан, тунгалаг дэвсгэртэй эсэх
- Зураг дээр үсэг, лого гараагүй эсэх (гарвал «remove all text» гэж засуулна)
- Файлын хэмжээ 300 KB-аас бага байвал апп хурдан ачаална. https://squoosh.app дээр WebP/PNG болгож шахаж болно; нэр нь `.png` хэвээр байх ёстой.

---

## 2. Lottie хөдөлгөөнт зураг

ChatGPT Lottie файл үүсгэж чаддаггүй. Хамгийн хялбар нь **LottieFiles.com**-оос үнэгүй хөдөлгөөнийг сонгоод брэндийн өнгөөр солих.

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
| `delivered.lottie` | «Хүрлээ!» (нэг л удаа тоглоно) | `success check`, `delivered package` | Ногоон ✓, хурдан (1.5 сек) |
| `empty.lottie` | Хоосон жагсаалт (дараа ашиглана) | `empty box` | Тайван, давталттай |

### Анхаарах
- Хэрэглэгч утсандаа «хөдөлгөөн багасгах» (reduce motion) тохиргоо асаасан бол апп Lottie-г тоглуулахгүй, оронд нь статик зураг харуулна.
- Нэг файл 150 KB-аас бага байхаар сонгоно; сул интернэттэй үед ч хурдан ачаалагдана.
- Хөдөлгөөн дэлгэц дээр 56–140px хэмжээтэй харагддаг тул нарийн жижиг хэсэггүй, энгийн хөдөлгөөн сонгоно.

---

## 3. Нэмж хийвэл сайн зүйлс

- **Курьерын жинхэнэ зураг**: одоо курьерын нэрийн эхний үсэг харагддаг. Курьерын профайлд зураг нэмбэл хэрэглэгч итгэл төрнө (дараагийн ажил).
- **Өвлийн хувилбар**: Улаанбаатарын өвлийн цастай замтай `hero` зураг. Брэндийг илүү «манайх» болгоно.

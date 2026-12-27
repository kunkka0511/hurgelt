# Од хүргэлт дүрслэлийн эцсийн prompt

PNG зургуудыг ImageGen-ээр үүсгэв. Машинтай дүрслэлд [ОД-ийн эх лого](../web/public/branding/od-logo.png)-г лавлах зураг болгон өгсөн. [Брэндийн заавар](BRAND-BOOK.md).

## 3D дүрслэлийн нийтлэг суурь

```text
Use case: stylized-concept. Production illustration asset for a modern Mongolian delivery tracking app. Cohesive soft 3D clay toy render, rounded shapes, matte finely modeled material, subtle bevels, 3/4 isometric viewpoint, warm soft studio light from upper left and a gentle contact shadow. Use vivid brand orange #F26A1B and deep navy #14213D with white, light grey #DFE3EA and natural kraft brown as appropriate. Modern, clean, small Mongolian decorative details only as specified. No text, logos, letters, typography or watermark. Clean true transparent background, not a drawn checkerboard or backdrop; preserve alpha and consistent generous margins.
```

Дүрс бүрийн доорх prompt-ыг нийтлэг суурийн ард залгаж ашиглав.

**truck.png**

```text
Square 1024×1024. A single compact modern delivery van, facing three quarters to the right, matte white body, bold orange front cabin, orange side stripe shaped like a subtle Mongolian cloud-scroll ending in a check mark, dark navy wheels and a light dusting of snow on roof. Centered, whole vehicle visible, silhouette reads at 56 CSS px.
```


**box.png**

```text
Square 1024×1024. A single closed kraft shipping box in crisp 3/4 view, visible top and two sides, orange tape with a small repeating navy ulzii endless-knot motif, white label on a side with simple grey strokes but no readable marks. Centered, no nearby props.
```


**phone-track.png**

```text
Square 1024×1024. A single dark navy smartphone upright and slightly tilted, screen showing a clean light grey simplified street map, a curving dark route line and a glowing orange destination pin. Chunky toy form, fully visible, palette and silhouettes clear at small UI scale.
```


**courier.png**

```text
Square 1024×1024. A friendly Mongolian delivery courier character, gender-neutral, full body visible with a warm smile and rosy cheeks, wearing an orange winter jacket with downturned fur-trimmed hood and a dark navy knit hat, holding a kraft box against their body with orange ulzii tape and waving gently with their free hand. Toy proportions, centered.
```


**delivered.png**

```text
Square 1024×1024. Open kraft delivery box with a prominent floating glossy green #1F9D55 circle and clean white check mark, light blue silk khadag scarf gently draped over one front edge and a few restrained orange confetti pieces. A single centered group, strong at small UI scale.
```


**empty.png**

```text
Square 1024×1024. Empty open kraft-cardboard box tipped slightly to one side with a little navy magnifying glass leaning against the front edge. Calm and slightly desaturated, rounded forms, isolated single centered group with clear open interior.
```


**hero.png**

```text
Wide 3:2 landscape 1536×1024. A single connected tabletop toy-world diorama with organic rounded edges: a winding pale road with dashed lines leads from white Mongolian gers on soft green steppe hills to a simplified modern Ulaanbaatar skyline backed by Bogd Khan mountain. The compact white-and-orange delivery van heads towards a large orange location pin. Clear blue-sky feel in the lighting only, with no literal sky plate; the silhouette around the whole diorama is true transparency.
```


## ОД логотой хувилбар

Image 1 нь тухайн анхны дүрслэл. Image 2 нь ОД-ийн эх PNG.

**truck.png**

```text
Strict edit. Image 1 is a clay-render delivery van asset to preserve. Image 2 is the supplied official ОД logo reference. Replace the large orange decorative swirl/check on the white cargo-side panel with one especially legible rendition of Image 2's original mark as automotive livery, oriented to the 3/4 perspective but retaining an upright unwarped arrangement. Match exactly the three black elongated four-point stars and the red Cyrillic characters ОД under them, including the Cyrillic Д's two protruding feet. Place it on the white section, centered, with generous clear space. A very subtle orange stroke can run low along the side if needed. Keep the identical van dimensions, pose, white box, navy wheels, orange cabin, existing small snow cap, screen, lighting and ground contact shadow. Retain the transparent alpha around the whole van. No additional branding, text or watermarks. Square transparent UI asset.
```


**phone-track.png**

```text
Strict edit. Image 1 is the clay-render smartphone map asset to keep. Image 2 is the supplied ОД logo reference. Add the logo as a small, clean, white-backed fleet decal on the visible orange cargo side of the miniature van on the smartphone screen. Reproduce its three four-point black stars and Cyrillic red ОД if sized to read, and preserve the clean single decal. Do not add the logo to the phone body or the map. Preserve camera, lighting, colors, composition, route, pin, other map elements, phone geometry, alpha transparency, aspect ratio and shadow. No other text or branding. Square UI asset.
```


**hero.png**

```text
Image 1 is the diorama to edit. Image 2 is the supplied official ОД mark and is the decal reference. Add one clean small square white-backed applique with the EXACT black three-star shapes above red Cyrillic ОД to the van's visible white cargo-side panel, with correct restrained perspective. No additional lettering or other marks. Whole wide 3:2 scene, outside the diorama use true zero-alpha transparent background. Retain Image 1's composition, vehicle position/size/orientation, orange pin, road, Bogd Khan mountains, Ulaanbaatar skyline, gers, spring green colors and soft matte 3D clay render. Preserve all scene elements. Do not paint a sky or colored backdrop outside the physical miniature.
```


**hero-winter.png**

```text
Image 1 is the diorama to edit. Image 2 is the supplied official ОД mark and is the decal reference. Add one clean small square white-backed applique with the EXACT black three-star shapes above red Cyrillic ОД to the van's visible white cargo-side panel, with correct restrained perspective. No additional lettering or other marks. Whole wide 3:2 scene, outside the diorama use true zero-alpha transparent background. Make a Mongolian winter counterpart of Image 1. Keep the same camera, physical diorama shape, layout, road, gers, pin, skyline, mountain, white/orange vehicle model and relative positions. Cover hills, gers and trees with fresh clean snow, add thin chimney smoke, frosted trees, a small light dusting on van roof and soft headlights, and use pale-blue early morning fill light. Keep the road and orange pin easy to read. Do not add a rectangular sky plate.
```


## Lottie

Таван хөдөлгөөнийг [Lottie хэсгийн prompt](ASSET-PROMPTS.md#2-lottie-хөдөлгөөнт-зураг)-ын дагуу JSON хэлбэрээр бүтээсэн. `on-the-way.json`-ийн машин дээр жижиг хэмжээний гурван одны дүрсийг ашиглав.

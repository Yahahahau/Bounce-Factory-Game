# Bounce Factory

เกมอาร์เคดแนวตั้งบนมือถือ โทนเซรามิกเคลือบสี โลกละหนึ่งสีหลัก
ยิงลูกบอล แตะเพื่อดึงมันกลางอากาศ ทำลายบล็อก เปิด Fever ล้มบอส แล้วลุยโลกต่อไป
เป็นเว็บ static ล้วน ไม่มีขั้นตอน build

**เล่น:** https://yahahahau.github.io/Bounce-Factory-Game/
เวอร์ชันก่อนหน้า: branch `heavy-v1` (สนามสั้น ก่อนกล้องและรีเบิร์ธ), `ceramic` (ก่อนฟิสิกส์ใหม่), `porcelain` (ขาวดำ), `alive` (การ์ตูนสีสด) และ `classic` (ดั้งเดิม)

## โครงสร้าง

```
index.html                 หน้าเกม (อยู่ที่ root)
assets/css/style.css       หน้าตาของเกม (โทนเปลี่ยนตามโลก, body.dark คือโลกมืด)
assets/css/galaxy.css      อนิเมชั่น UI ดัดแปลงจาก Uiverse Galaxy (MIT, เครดิตอยู่ในไฟล์)
assets/css/chat.css        หน้าตาแชท BOBAI
assets/fonts/              ฟอนต์ Anuphan (ไทย + อังกฤษ, SIL OFL)
assets/local-preview.js    ใช้เฉพาะตอนดับเบิลคลิกเปิด index.html (file://) บนเว็บจริงไม่ถูกโหลด
audio/                     เพลงและเสียงเอฟเฟกต์
sprites/                   sprite sheet (PNG) + ตำแหน่งเฟรม (XML) และ coin-face.png หน้าเหรียญที่ตัดจากชีตเดิม (coin.png/xml เก็บไว้เป็นต้นฉบับ เกมไม่ได้โหลด)
game/assets.js             path ของไฟล์ทั้งหมดรวมไว้ที่นี่
game/core.js               ระบบเซฟ (localStorage) และข้อความในเกม EN/TH
game/audio.js              ระบบเสียง
game/impact.js             เอฟเฟกต์ตอนชน
game/coin3d.js             เหรียญ 3D (WebGL + เชดเดอร์) ทั้งตัวนับและเหรียญที่บิน
game/camera.js             กล้องตามลูกบอล ฐานยิงเลื่อนขึ้น แผนที่ขอบขวา ความกว้างสนามตามจอ
game/rebirth.js            รีเบิร์ธ: เงื่อนไข ตัวคูณเหรียญ เพดานเลเวลอัปเกรด
game/bobai-chat.js         หน้าแชท BOBAI ประวัติแชท และความรู้เรื่องเกม EN/TH
game/bob-brain.js          สมองออฟไลน์ของ BOBAI: เข้าใจคำพิมพ์ผิด สั่งงานในเกม โค้ช มินิเกม
game/art.js                งานวาด: วัสดุ บล็อก ลูกบอล บอส สนาม
game/physics.js            ฟิสิกส์ลูกบอล: หาจุดชนแบบต่อเนื่อง สะท้อนแบบกระจก สปิน แรงดึง
game/fx.js                 พาร์ติเคิล สายฟ้า คลื่นกระแทก และหางลูกบอลของแต่ละสกิน
game/heavy.js              สโลว์โมชั่น (เส้นโค้งเวลา ease-in) เลขคอมโบ และตัวเลขที่กระแทกออกจากบล็อก
game/game.js               กติกา Wave บอส Fever การควบคุม และลูปหลัก
game/maker.js              หน้าออกแบบลูกบอล: ตัวเลือกสีทำเอง ลาย 6 แบบ ตัวอย่างสด
game/ui.js                 ปุ่มอัปเกรด ปุ่มยิง ภารกิจ สกิน เมนูหยุด
tools/build-local-preview.py   สร้าง assets/local-preview.js ใหม่หลังแก้ไฟล์เสียงหรือ XML
```

## Deploy

- **GitHub Pages:** Settings → Pages → Deploy from a branch → `main` / `(root)`
- **Netlify หรือ static hosting อื่น:** อัปโหลดทั้งโฟลเดอร์ ไม่ต้องตั้ง build command

ชื่อไฟล์และโฟลเดอร์ต้องตรงตัวพิมพ์เล็ก-ใหญ่ เพราะเว็บเซิร์ฟเวอร์ส่วนใหญ่แยก `audio` กับ `Audio`

## BOBAI

บนเว็บนี้ BOBAI ทำงานในเบราว์เซอร์ทั้งหมด ไม่ได้ต่อกับโมเดล AI จึงคุยได้เรื่องเกม สั่งงานในเกม คิดเลข บอกเวลา และเล่นมินิเกม
ถ้าไม่รู้จะบอกว่าไม่รู้ การคุยอิสระทุกเรื่องใช้ได้เฉพาะเวอร์ชันที่เปิดใน claude.ai
ประวัติแชทและชื่อผู้เล่นเก็บไว้ในเครื่องเท่านั้น ลบได้จากปุ่มตั้งค่าในแชท

## เครดิต

อนิเมชั่น UI ดัดแปลงจาก [Uiverse Galaxy](https://github.com/uiverse-io/galaxy) (MIT License) ผลงานของ Na3ar-17, Pradeepsaranbishnoi, Yaya12085, dylanharriscameron, adamgiebl, Juanes200122 และ Nawsome

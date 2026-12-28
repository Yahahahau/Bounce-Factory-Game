# Bounce Factory

เกมอาร์เคดแนวตั้งบนมือถือ โทนเซรามิกเคลือบสี โลกละหนึ่งสีหลัก
ยิงลูกบอล แตะเพื่อดึงมันกลางอากาศ ทำลายบล็อก เปิด Fever ล้มบอส แล้วลุยโลกต่อไป
เป็นเว็บ static ล้วน ไม่มีขั้นตอน build

**เล่น:** https://yahahahau.github.io/Bounce-Factory-Game/
เวอร์ชันก่อนหน้า: branch `porcelain` (ขาวดำ), `alive` (การ์ตูนสีสด) และ `classic` (ดั้งเดิม)

## โครงสร้าง

```
index.html                 หน้าเกม (อยู่ที่ root)
assets/css/style.css       หน้าตาของเกม (โทนเปลี่ยนตามโลก, body.dark คือโลกมืด)
assets/css/galaxy.css      อนิเมชั่น UI ดัดแปลงจาก Uiverse Galaxy (MIT, เครดิตอยู่ในไฟล์)
assets/css/chat.css        หน้าตาแชท BOBAI
assets/fonts/              ฟอนต์ Anuphan (ไทย + อังกฤษ, SIL OFL)
assets/local-preview.js    ใช้เฉพาะตอนดับเบิลคลิกเปิด index.html (file://) บนเว็บจริงไม่ถูกโหลด
audio/                     เพลงและเสียงเอฟเฟกต์
sprites/                   sprite sheet (PNG) + ตำแหน่งเฟรม (XML)
game/lib/matter.min.js     ฟิสิกส์ Matter.js 0.19.0
game/assets.js             path ของไฟล์ทั้งหมดรวมไว้ที่นี่
game/core.js               ระบบเซฟ (localStorage) และข้อความในเกม EN/TH
game/audio.js              ระบบเสียง
game/impact.js             เอฟเฟกต์ตอนชน
game/coin-icon.js          ไอคอนเหรียญหมุนบน HUD
game/bobai-chat.js         ผู้ช่วย BOBAI และข้อความแชท EN/TH
game/art.js                งานวาด: วัสดุ บล็อก ลูกบอล บอส สนาม
game/game.js               กติกา ฟิสิกส์ Wave บอส Fever การควบคุม และลูปหลัก
game/ui.js                 ปุ่มอัปเกรด ปุ่มยิง ภารกิจ สกิน เมนูหยุด
tools/build-local-preview.py   สร้าง assets/local-preview.js ใหม่หลังแก้ไฟล์เสียงหรือ XML
```

## Deploy

- **GitHub Pages:** Settings → Pages → Deploy from a branch → `main` / `(root)`
- **Netlify หรือ static hosting อื่น:** อัปโหลดทั้งโฟลเดอร์ ไม่ต้องตั้ง build command

ชื่อไฟล์และโฟลเดอร์ต้องตรงตัวพิมพ์เล็ก-ใหญ่ เพราะเว็บเซิร์ฟเวอร์ส่วนใหญ่แยก `audio` กับ `Audio`

## BOBAI

บนเว็บนี้ BOBAI ทำงานโหมดออฟไลน์ ตอบเรื่องเกมจากค่าจริงในโค้ด ส่วนการคุยอิสระใช้ได้เฉพาะเวอร์ชันที่เปิดใน claude.ai

## เครดิต

อนิเมชั่น UI ดัดแปลงจาก [Uiverse Galaxy](https://github.com/uiverse-io/galaxy) (MIT License) ผลงานของ Na3ar-17, Pradeepsaranbishnoi, Yaya12085, dylanharriscameron, adamgiebl, Juanes200122 และ Nawsome

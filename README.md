# Bounce Factory

เกมอาร์เคดแนวตั้งบนมือถือ ยิงลูกบอลเด้งชนบล็อก เก็บเหรียญ อัปเกรด แล้วลุย Wave ต่อไป
เป็นเว็บ static ล้วน ไม่มีขั้นตอน build

**เล่น:** https://yahahahau.github.io/Bounce-Factory-Game/

## โครงสร้าง

```
index.html                 หน้าเกม (อยู่ที่ root)
assets/css/style.css       หน้าตาทั้งหมด
assets/local-preview.js    ใช้เฉพาะตอนดับเบิลคลิกเปิด index.html (file://) บนเว็บจริงไม่ถูกโหลด
audio/                     เพลงและเสียงเอฟเฟกต์
sprites/                   sprite sheet (PNG) + ตำแหน่งเฟรม (XML)
game/lib/matter.min.js     ฟิสิกส์ Matter.js 0.19.0
game/assets.js             path ของไฟล์ทั้งหมดรวมไว้ที่นี่
game/core.js               ค่าพื้นฐานและระบบเซฟ (localStorage)
game/audio.js              ระบบเสียง
game/impact.js             เอฟเฟกต์ตอนชน
game/coin-icon.js          ไอคอนเหรียญหมุนบน HUD
game/bobai-chat.js         ผู้ช่วย BOBAI และข้อความ EN/TH
game/game.js               อัปเกรด ฟิสิกส์ Wave การควบคุม และการวาดภาพ
tools/build-local-preview.py   สร้าง assets/local-preview.js ใหม่หลังแก้ไฟล์เสียงหรือ XML
```

## Deploy

- **GitHub Pages:** Settings → Pages → Deploy from a branch → `main` / `(root)`
- **Netlify หรือ static hosting อื่น:** อัปโหลดทั้งโฟลเดอร์ ไม่ต้องตั้ง build command

ชื่อไฟล์และโฟลเดอร์ต้องตรงตัวพิมพ์เล็ก-ใหญ่ เพราะเว็บเซิร์ฟเวอร์ส่วนใหญ่แยก `audio` กับ `Audio`

## BOBAI

บนเว็บนี้ BOBAI ทำงานโหมดออฟไลน์ ตอบเรื่องเกมจากค่าจริงในโค้ด ส่วนการคุยอิสระใช้ได้เฉพาะเวอร์ชันที่เปิดใน claude.ai

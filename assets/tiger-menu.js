(function () {
      const root = document.querySelector("[data-tm-bot]");
      if (!root) return;
      const log = root.querySelector("[data-tm-log]");
      const form = root.querySelector("[data-tm-form]");
      const input = root.querySelector("[data-tm-input]");
      const replies = {
        th: {
          hello: "สวัสดีค่ะ\nเลือกหัวข้อได้เลยค่ะ ราคา, วิธีสั่ง, เวลาเปิด, เดลิเวอรี, สาขา หรือโทร",
          menu: "หม่าล่าเสียบไม้เริ่มประมาณ 15 บาท\nมีหม่าล่า ปิ้งย่าง เครื่องดื่ม ของทานเล่น\nเนื้อ ลิ้น แกะ ขาหมู หมู และผัก เลือกความเผ็ดและกระเทียมได้\nยังมีสลัดแตงกวา เกี๊ยว เส้น ข้าว และผักผัด\nWongnai ระบุประมาณ 101–250 บาทต่อคนในสาขาส่วนใหญ่\nเมนูเต็ม https://www.canva.com/design/DAHYRuGnW98",
          order: "สั่งอาหารโทร 096-730-8865\nหรือทัก LINE @tigermala",
          hours: "สาขา ม.ธุรกิจบัณฑิตย์ (DPU) เปิด 17:00–03:00\nการ์ดในคลิประบุว่าสาขา RCA เปิดถึง 04:00",
          delivery: "เดลิเวอรีและซื้อกลับ สอบถามร้านที่ 096-730-8865 หรือ LINE @tigermala",
          branches: "DPU ม.ธุรกิจบัณฑิตย์ 17:00–03:00\n315 หมู่ 6 ซ.ประชาชื่น 12 ทุ่งสองห้อง หลักสี่ (ร้านอยู่หัวสะพาน)\n064-345-2986\n\nสีลม แยกนราธิวาส 064-085-7566\nห้วยขวาง พระราม 9 080-203-6001\nRCA 064-119-1896\nบ่อวิน ชลบุรี 096-730-8865",
          contact: "สอบถาม / สั่งอาหาร 096-730-8865\nWeChat tiger7586\nLINE @tigermala\nDPU 064-345-2986\nสีลม 064-085-7566\nห้วยขวาง 080-203-6001\nRCA 064-119-1896\nบ่อวิน 096-730-8865",
          booking: "กดจองห้อง VIP ในเมนู LINE เลือกสาขา วัน และเวลาที่ยังว่าง จากนั้นทำตามขั้นตอนมัดจำบนหน้าจอง",
          fallback: "ถามราคา วิธีสั่ง เวลาเปิด เดลิเวอรี สาขา หรือเบอร์โทรได้เลยค่ะ"
        },
        en: {
          hello: "Hello!\nAsk about prices, ordering, hours, delivery, branches, or a phone number.",
          menu: "Mala skewers start around 15 THB.\nCategories: Mala, Grill, Drinks, Snacks.\nBeef, tongue, lamb, pork leg, pork, and vegetables. Choose the spice level and add garlic.\nAlso cucumber salad, dumplings, noodles, rice, and stir-fried vegetables.\nWongnai lists 101–250 THB per person at most branches.\nFull menu https://www.canva.com/design/DAHYRuGnW98",
          order: "Order by phone 096-730-8865\nor LINE @tigermala.",
          hours: "Dhurakij Pundit Univ. (DPU) is open 17:00–03:00.\nThe TikTok card says the RCA branch stays open until 04:00.",
          delivery: "For delivery or takeaway, call 096-730-8865 or message LINE @tigermala.",
          branches: "DPU, 17:00–03:00\n315 Moo 6, Soi Prachachuen 12, Thung Song Hong, Lak Si. The shop is at the bridge head.\n064-345-2986\n\nSilom, Naradhiwas junction 064-085-7566\nHuai Khwang, Rama 9 080-203-6001\nRCA 064-119-1896\nBowin, Chonburi 096-730-8865",
          contact: "Orders 096-730-8865\nWeChat tiger7586\nLINE @tigermala\nDPU 064-345-2986\nSilom 064-085-7566\nHuai Khwang 080-203-6001\nRCA 064-119-1896\nBowin 096-730-8865",
          booking: "Choose VIP booking in the LINE menu, select a branch, date and available time, then follow the deposit instructions.",
          fallback: "Ask about the menu, ordering, hours, delivery, branches, or phone numbers."
        },
        zh: {
          hello: "你好！\n可以问菜单、点餐、营业时间、外卖、分店或电话。",
          menu: "麻辣烤串约 15 泰铢起。\n分类：麻辣、烧烤、饮品、小吃。\n牛肉、牛舌、羊肉、猪脚、猪肉和蔬菜，可选辣度并加蒜。\n还有拍黄瓜、饺子、面、饭和炒蔬菜。\nWongnai 显示多数分店人均约 101–250 泰铢。\n完整菜单 https://www.canva.com/design/DAHYRuGnW98",
          order: "点餐请致电 096-730-8865\n或 LINE @tigermala。",
          hours: "DPU 博仁大学附近营业时间 17:00–03:00。\nTikTok 卡片写 RCA 店营业至凌晨 4 点。",
          delivery: "外卖或外带请致电 096-730-8865，或联系 LINE @tigermala。",
          branches: "DPU 博仁大学附近 17:00–03:00\n315 村 6，Prachachuen 12 巷，桥头\n064-345-2986\n\nSilom 是隆店 064-085-7566\nHuai Khwang 汇权拉玛九店 080-203-6001\nRCA 店 064-119-1896\nBowin 波汶 096-730-8865",
          contact: "咨询 / 点餐 096-730-8865\nWeChat tiger7586\nLINE @tigermala\nDPU 064-345-2986\nSilom 064-085-7566\nHuai Khwang 080-203-6001\nRCA 064-119-1896\nBowin 096-730-8865",
          booking: "在 LINE 菜单中选择预订 VIP 包间，选择分店、日期和可用时段，并按提示支付订金。",
          fallback: "可以问菜单、点餐、营业时间、外卖、分店或电话。"
        }
      };
      let lang = "th";
      function detect(text) {
        if (/[\u4e00-\u9fff]/.test(text)) return "zh";
        if (/[ก-๙]/.test(text)) return "th";
        if (/[a-z]/i.test(text)) return "en";
        return lang;
      }
      function intent(text) {
        const q = text.toLowerCase();
        if (/จอง|ที่จอด|จ่าย|订座|停车|付款|parking|booking/.test(q)) return "booking";
        if (/เดลิ|delivery|外卖|takeaway|กลับบ้าน|外带/.test(q)) return "delivery";
        if (/ราคา|เมนู|menu|price|菜单|多少钱|skewers|หม่าล่า|wongnai/.test(q)) return "menu";
        if (/สาขา|branch|分店|dpu|สีลม|silom|rca|บ่อวิน|ห้วยขวาง/.test(q)) return "branches";
        if (/เวลา|เปิด|hour|open|营业|几点/.test(q)) return "hours";
        if (/สั่ง|order|grab|点餐|怎么点/.test(q)) return "order";
        if (/โทร|ติดต่อ|phone|wechat|line|contact|联系|微信|เบอร์/.test(q)) return "contact";
        if (/สวัสดี|hello|hi|你好|嗨/.test(q)) return "hello";
        return "fallback";
      }
      function bubble(text, who) {
        const el = document.createElement("div");
        el.className = "tm-bubble " + who;
        el.textContent = text;
        log.appendChild(el);
        log.scrollTop = log.scrollHeight;
      }
      function setLang(next) {
        lang = next;
        root.querySelectorAll("[data-tm-lang]").forEach((btn) => {
          btn.setAttribute("aria-pressed", btn.getAttribute("data-tm-lang") === next ? "true" : "false");
        });
      }
      function answer(text) {
        const trimmed = text.trim();
        if (!trimmed) return;
        const use = detect(trimmed);
        setLang(use);
        bubble(trimmed, "me");
        bubble(replies[use][intent(trimmed)], "bot");
        input.value = "";
      }
      root.querySelectorAll("[data-tm-lang]").forEach((btn) => {
        btn.addEventListener("click", () => {
          setLang(btn.getAttribute("data-tm-lang"));
          bubble(replies[lang].hello, "bot");
        });
      });
      root.querySelectorAll("[data-tm-ask]").forEach((btn) => {
        btn.addEventListener("click", () => bubble(replies[lang][btn.getAttribute("data-tm-ask")], "bot"));
      });
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        answer(input.value);
      });
      bubble(replies.th.hello, "bot");
    })();

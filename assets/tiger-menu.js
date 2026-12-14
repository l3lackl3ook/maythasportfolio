(function () {
      const root = document.querySelector("[data-tm-bot]");
      if (!root) return;
      const log = root.querySelector("[data-tm-log]");
      const form = root.querySelector("[data-tm-form]");
      const input = root.querySelector("[data-tm-input]");
      const replies = {
        th: {
          hello: "สวัสดีค่ะ ต้องการจองห้อง VIP ดูเมนู หรือสอบถามเวลาเปิดของสาขาไหนคะ",
          menu: "หม่าล่าเสียบไม้เริ่มประมาณ 15 บาท\nมีหม่าล่า ปิ้งย่าง เครื่องดื่ม ของทานเล่น\nเนื้อ ลิ้น แกะ ขาหมู หมู และผัก เลือกความเผ็ดและกระเทียมได้\nยังมีสลัดแตงกวา เกี๊ยว เส้น ข้าว และผักผัด\nWongnai ระบุประมาณ 101–250 บาทต่อคนในสาขาส่วนใหญ่\nเมนูเต็ม https://www.canva.com/design/DAHYRuGnW98",
          order: "เลือกสาขาแล้วสอบถามพนักงานเรื่องรายการที่ต้องการสั่งได้เลยค่ะ",
          hours: "สาขา ม.ธุรกิจบัณฑิตย์ (DPU) เปิด 17:00–03:00\nการ์ดในคลิประบุว่าสาขา RCA เปิดถึง 04:00",
          delivery: "แจ้งสาขาและพื้นที่จัดส่งให้พนักงานตรวจสอบรอบส่งได้เลยค่ะ",
          branches: "เลือกสาขาบนหน้าจองเพื่อดูห้องและช่วงเวลาที่ยังว่างค่ะ",
          contact: "หน้านี้เป็นตัวอย่างการตอบแชต กรุณาติดต่อพนักงานผ่านบัญชี LINE ของร้านโดยตรงค่ะ",
          booking: "กดจองห้อง VIP ในเมนู LINE เลือกสาขา วัน และเวลาที่ยังว่าง จากนั้นทำตามขั้นตอนมัดจำบนหน้าจอง",
          fallback: "ลองถามเรื่องจองห้อง VIP เมนู เวลาเปิด หรือเลือกสาขาได้ค่ะ"
        },
        en: {
          hello: "Hello! Ask about VIP room bookings, the menu or branch hours.",
          menu: "Mala skewers start around 15 THB.\nCategories: Mala, Grill, Drinks, Snacks.\nBeef, tongue, lamb, pork leg, pork, and vegetables. Choose the spice level and add garlic.\nAlso cucumber salad, dumplings, noodles, rice, and stir-fried vegetables.\nWongnai lists 101–250 THB per person at most branches.\nFull menu https://www.canva.com/design/DAHYRuGnW98",
          order: "Select a branch and ask the staff about your order.",
          hours: "Dhurakij Pundit Univ. (DPU) is open 17:00–03:00.\nThe TikTok card says the RCA branch stays open until 04:00.",
          delivery: "Ask the branch to confirm availability for your delivery area.",
          branches: "Choose a branch on the booking page to see available rooms and times.",
          contact: "This is a demo. Please contact staff through the restaurant’s LINE account.",
          booking: "Choose VIP booking in the LINE menu, select a branch, date and available time, then follow the deposit instructions.",
          fallback: "Ask about VIP booking, the menu, opening hours or branches."
        },
        zh: {
          hello: "你好！可以咨询预订 VIP 包间、菜单或分店营业时间。",
          menu: "麻辣烤串约 15 泰铢起。\n分类：麻辣、烧烤、饮品、小吃。\n牛肉、牛舌、羊肉、猪脚、猪肉和蔬菜，可选辣度并加蒜。\n还有拍黄瓜、饺子、面、饭和炒蔬菜。\nWongnai 显示多数分店人均约 101–250 泰铢。\n完整菜单 https://www.canva.com/design/DAHYRuGnW98",
          order: "请选择分店，向工作人员咨询点餐。",
          hours: "DPU 博仁大学附近营业时间 17:00–03:00。\nTikTok 卡片写 RCA 店营业至凌晨 4 点。",
          delivery: "请联系分店确认配送范围和时间。",
          branches: "请在预订页面选择分店，查看可用包间和时段。",
          contact: "这是演示页面。请通过餐厅的 LINE 帐号联系工作人员。",
          booking: "在 LINE 菜单中选择预订 VIP 包间，选择分店、日期和可用时段，并按提示支付订金。",
          fallback: "可以咨询包间预订、菜单、营业时间或分店。"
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
        if (/จอง|ห้อง|订座|预订|包间|reservation|book(ing)?|vip/.test(q)) return "booking";
        if (/เดลิ|delivery|外卖|takeaway|กลับบ้าน|外带/.test(q)) return "delivery";
        if (/ราคา|เมนู|menu|price|菜单|多少钱|skewers|หม่าล่า|wongnai/.test(q)) return "menu";
        if (/สาขา|branch|分店|dpu|สีลม|silom|rca|บ่อวิน|ห้วยขวาง/.test(q)) return "branches";
        if (/เวลา|เปิด|hour|open|营业|几点/.test(q)) return "hours";
        if (/สั่ง|order|grab|点餐|怎么点/.test(q)) return "order";
        if (/ที่จอด|จ่าย|停车|付款|parking|payment|โทร|ติดต่อ|phone|wechat|line|contact|联系|微信|เบอร์/.test(q)) return "contact";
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

// scripts/test-chatbot-bilingual.ts
// Mộc Ngôn Hương — Bilingual Chatbot Greeting Card & VI/EN Parity Test Suite
// Runs deterministic unit tests AND Playwright Desktop + Mobile E2E tests.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';

import { assistant as viAssistant } from '../src/locales/vi/assistant';
import { assistant as enAssistant } from '../src/locales/en/assistant';
import {
  classifyIntent,
  createInitialContext,
  processUserMessage,
  generateCardSuggestions,
  getQuickRepliesForIntent,
  AssistantIntent,
  RecipientCategory,
  OccasionCategory,
} from '../src/assistant/index';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const require = createRequire(import.meta.url);

const VIETNAMESE_LEAK_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/**
 * Check whether an English chatbot reply accidentally leaks Vietnamese prose
 * (excluding proper Vietnamese brand/place/product names intentionally kept in English copy).
 */
function stripAllowedBrandTerms(text: string): string {
  return text
    .replace(/Mộc Ngôn Hương/gi, '')
    .replace(/La Bằng/gi, '')
    .replace(/Tâm Ý/gi, '')
    .replace(/Thái Nguyên/gi, '')
    .replace(/Tam Đảo/gi, '')
    .replace(/Thương/gi, '')
    .replace(/Cảm/gi, '')
    .replace(/Nhớ/gi, '')
    .replace(/Phố Hàng Điếu/gi, '');
}

function assertPureEnglish(text: string, contextLabel: string) {
  const cleaned = stripAllowedBrandTerms(text);
  assert(
    !VIETNAMESE_LEAK_RE.test(cleaned),
    `[${contextLabel}] English output leaked Vietnamese diacritics:\n${text}`
  );
  assert(
    !/\*\*me\*\*|\*\*bo\*\*|\*\*thay co\*\*|\*\*nguoi thuong\*\*|289\.000đ|399\.000đ/i.test(text),
    `[${contextLabel}] English output leaked raw Vietnamese token/currency:\n${text}`
  );
}

function assertPureVietnamese(text: string, contextLabel: string) {
  assert(
    !/\*\*(mother|mom|father|dad|teacher|partner|friend|for my mom|for mom)\*\*|I prepared 3|Help me write|Try another style|Warm & Heartfelt|Formal & Gracious|Brief & Sweet/i.test(
      text
    ),
    `[${contextLabel}] Vietnamese output leaked English token/copy:\n${text}`
  );
}

function runUnitTests() {
  console.log('====================================================================');
  console.log('💬 MỘC NGÔN HƯƠNG — BILINGUAL CHATBOT UNIT TEST SUITE (VI & EN)');
  console.log('====================================================================\n');

  // ------------------------------------------------------------------
  // 1. Quick-Reply Entry Points (Open, Reset, Greeting, Fallback)
  // ------------------------------------------------------------------
  console.log('▶ TEST 1: Quick-reply parity on open, reset, greeting & fallback');
  assert(
    (viAssistant.chrome.initialQuickReplies as readonly string[]).includes('Hỗ trợ viết lời chúc'),
    'VI initialQuickReplies must include "Hỗ trợ viết lời chúc"'
  );
  assert(
    (enAssistant.chrome.initialQuickReplies as readonly string[]).includes('Help me write a gift card message'),
    'EN initialQuickReplies must include "Help me write a gift card message"'
  );
  assert.equal(
    viAssistant.chrome.initialQuickReplies.length,
    enAssistant.chrome.initialQuickReplies.length,
    'VI and EN initialQuickReplies must have identical count'
  );

  for (const intent of ['GREETING', 'CLEAR_CONTEXT', 'FALLBACK_CLARIFY'] as AssistantIntent[]) {
    const viQrs = getQuickRepliesForIntent(intent, 'vi');
    const enQrs = getQuickRepliesForIntent(intent, 'en');
    assert(
      viQrs.includes('Hỗ trợ viết lời chúc'),
      `VI ${intent} quick replies missing "Hỗ trợ viết lời chúc": ${JSON.stringify(viQrs)}`
    );
    assert(
      enQrs.includes('Help me write a gift card message'),
      `EN ${intent} quick replies missing "Help me write a gift card message": ${JSON.stringify(enQrs)}`
    );
  }

  // Verify unrecognized inputs fall back cleanly AND include card-writing quick reply
  const viFallback = processUserMessage('zxqwy blabla không rõ ý này', createInitialContext(), undefined, 'vi');
  assert.equal(viFallback.reply.intent, 'FALLBACK_CLARIFY');
  assert(viFallback.reply.suggestedQuickReplies?.includes('Hỗ trợ viết lời chúc'));
  assertPureVietnamese(viFallback.reply.text, 'VI fallback');

  const enFallback = processUserMessage('zxqwy blabla totally unknown gibberish', createInitialContext(), undefined, 'en');
  assert.equal(enFallback.reply.intent, 'FALLBACK_CLARIFY');
  assert(enFallback.reply.suggestedQuickReplies?.includes('Help me write a gift card message'));
  assertPureEnglish(enFallback.reply.text, 'EN fallback');

  // Verify EVERY quick reply chip across ALL intents resolves cleanly (zero dead buttons)
  const allIntents: AssistantIntent[] = [
    'GREETING',
    'PRODUCT_INQUIRY',
    'RECOMMEND_PRODUCT',
    'PRICE_INQUIRY',
    'BUDGET_FILTER',
    'CHEAPER_ALTERNATIVE',
    'GIFT_CARD_WRITING',
    'BREWING_GUIDE',
    'SHIPPING_POLICY',
    'PAYMENT_POLICY',
    'RETURN_POLICY',
    'CORPORATE_GIFTING',
    'DISCOUNT_INQUIRY',
    'ORIGIN_STORY',
    'STORE_CONTACT',
    'CLEAR_CONTEXT',
    'FALLBACK_CLARIFY',
  ];

  const allQuickReplies: Array<{ locale: 'vi' | 'en'; label: string }> = [
    ...(viAssistant.chrome.initialQuickReplies as readonly string[]).map((label) => ({
      locale: 'vi' as const,
      label,
    })),
    ...(enAssistant.chrome.initialQuickReplies as readonly string[]).map((label) => ({
      locale: 'en' as const,
      label,
    })),
  ];

  for (const intent of allIntents) {
    for (const hasCardTarget of [false, true]) {
      for (const locale of ['vi', 'en'] as const) {
        for (const label of getQuickRepliesForIntent(intent, locale, { hasCardTarget })) {
          allQuickReplies.push({ locale, label });
        }
      }
    }
  }

  for (const item of allQuickReplies) {
    const cls = classifyIntent(item.label);
    assert.notEqual(
      cls.intent,
      'FALLBACK_CLARIFY',
      `Quick reply (${item.locale}) "${item.label}" fell back to FALLBACK_CLARIFY!`
    );
  }
  console.log(`  ✅ PASS: All entry-point quick replies present & ${allQuickReplies.length} chip routes verified non-fallback`);

  // ------------------------------------------------------------------
  // 2. All Required English & Vietnamese Card-Writing Queries
  // ------------------------------------------------------------------
  console.log('\n▶ TEST 2: English & Vietnamese card-writing recognition + occasion/recipient fidelity');
  const enCardCases: Array<{
    query: string;
    expectedRecipient?: RecipientCategory;
    expectedOccasion?: OccasionCategory;
    cardContentRegex: RegExp;
  }> = [
    {
      query: 'Help me write a gift card message',
      expectedRecipient: undefined,
      expectedOccasion: undefined,
      cardContentRegex: /tea|peace|wish|care/i,
    },
    {
      query: 'Write a gift card message.',
      expectedRecipient: undefined,
      expectedOccasion: undefined,
      cardContentRegex: /tea|peace|wish|care/i,
    },
    {
      query: 'Help me write a birthday wish.',
      expectedRecipient: undefined,
      expectedOccasion: 'birthday',
      cardContentRegex: /birthday/i,
    },
    {
      query: 'Write a greeting card for my mother.',
      expectedRecipient: 'mother',
      expectedOccasion: undefined,
      cardContentRegex: /\bMom\b/,
    },
    {
      query: 'Write a gift card note.',
      expectedRecipient: undefined,
      expectedOccasion: undefined,
      cardContentRegex: /tea|peace|wish|care/i,
    },
    {
      query: 'Help me write a thank-you message.',
      expectedRecipient: undefined,
      expectedOccasion: 'gratitude',
      cardContentRegex: /thank|gratitude|appreciation/i,
    },
    {
      query: 'Help me write a birthday wish for my mom',
      expectedRecipient: 'mother',
      expectedOccasion: 'birthday',
      cardContentRegex: /birthday.*Mom|Mom.*birthday/i,
    },
    {
      query: 'Help me write a thank-you note for my teacher',
      expectedRecipient: 'teacher',
      expectedOccasion: 'gratitude',
      cardContentRegex: /Teacher/i,
    },
    {
      query: "Write a Teachers' Day wish for my teacher",
      expectedRecipient: 'teacher',
      expectedOccasion: 'teachers_day',
      cardContentRegex: /Teachers' Day/i,
    },
    {
      query: "Write a Mother's Day card for my mother",
      expectedRecipient: 'mother',
      expectedOccasion: 'women_day',
      cardContentRegex: /Mom/i,
    },
    {
      query: 'Help me write a birthday wish for my dad',
      expectedRecipient: 'father',
      expectedOccasion: 'birthday',
      cardContentRegex: /Dad/i,
    },
  ];

  for (const tc of enCardCases) {
    const cls = classifyIntent(tc.query);
    assert.equal(cls.intent, 'GIFT_CARD_WRITING', `Expected GIFT_CARD_WRITING for "${tc.query}", got ${cls.intent}`);
    assert.equal(
      cls.entities.recipient,
      tc.expectedRecipient,
      `Recipient mismatch for "${tc.query}": got ${cls.entities.recipient}, expected ${tc.expectedRecipient}`
    );
    assert.equal(
      cls.entities.occasion,
      tc.expectedOccasion,
      `Occasion mismatch for "${tc.query}": got ${cls.entities.occasion}, expected ${tc.expectedOccasion}`
    );

    const res = processUserMessage(tc.query, createInitialContext(), undefined, 'en');
    assert.equal(res.reply.intent, 'GIFT_CARD_WRITING');
    assertPureEnglish(res.reply.text, tc.query);
    assert(res.reply.cardSuggestions && res.reply.cardSuggestions.length === 3, `Expected 3 card suggestions for "${tc.query}"`);
    const styles = res.reply.cardSuggestions.map((c) => c.style);
    assert.deepEqual(styles, ['warm', 'formal', 'short']);
    for (const c of res.reply.cardSuggestions) {
      assertPureEnglish(c.text, `${tc.query} (${c.style})`);
      assertPureEnglish(c.recipient, `${tc.query} recipient`);
      assert(c.text.length <= 280, `Card exceeded 280 chars (${c.text.length}): ${c.text}`);
      assert.equal(c.charCount, c.text.length);
      assert(tc.cardContentRegex.test(c.text), `Card (${c.style}) for "${tc.query}" did not match ${tc.cardContentRegex}: ${c.text}`);
    }
  }

  const viCardCases: Array<{
    query: string;
    expectedRecipient?: RecipientCategory;
    expectedOccasion?: OccasionCategory;
    cardContentRegex: RegExp;
  }> = [
    {
      query: 'Hỗ trợ viết lời chúc',
      expectedRecipient: undefined,
      expectedOccasion: undefined,
      cardContentRegex: /trà|an|chúc/i,
    },
    {
      query: 'Viết lời chúc sinh nhật mẹ',
      expectedRecipient: 'mother',
      expectedOccasion: 'birthday',
      cardContentRegex: /sinh nhật.*Mẹ|Mẹ.*sinh nhật/i,
    },
    {
      query: 'Viết lời chúc cảm ơn thầy cô',
      expectedRecipient: 'teacher',
      expectedOccasion: 'gratitude',
      cardContentRegex: /Thầy Cô/i,
    },
    {
      query: 'Viết lời chúc 20/11 tặng thầy cô',
      expectedRecipient: 'teacher',
      expectedOccasion: 'teachers_day',
      cardContentRegex: /20\/11/,
    },
  ];

  for (const tc of viCardCases) {
    const cls = classifyIntent(tc.query);
    assert.equal(cls.intent, 'GIFT_CARD_WRITING', `Expected GIFT_CARD_WRITING for "${tc.query}", got ${cls.intent}`);
    assert.equal(cls.entities.recipient, tc.expectedRecipient, `Recipient mismatch for "${tc.query}"`);
    assert.equal(cls.entities.occasion, tc.expectedOccasion, `Occasion mismatch for "${tc.query}"`);
    const res = processUserMessage(tc.query, createInitialContext(), undefined, 'vi');
    assertPureVietnamese(res.reply.text, tc.query);
    assert.equal(res.reply.cardSuggestions?.length, 3);
    for (const c of res.reply.cardSuggestions!) {
      assertPureVietnamese(c.text, `${tc.query} (${c.style})`);
      assert(c.text.length <= 280);
      assert(tc.cardContentRegex.test(c.text), `VI card (${c.style}) for "${tc.query}" missed ${tc.cardContentRegex}: ${c.text}`);
    }
  }
  console.log(`  ✅ PASS: ${enCardCases.length} EN + ${viCardCases.length} VI card-writing cases verified`);

  // ------------------------------------------------------------------
  // 3. Multi-turn Card Flow + Style Cycling + Product Transition
  // ------------------------------------------------------------------
  console.log('\n▶ TEST 3: Multi-turn card follow-ups, style cycling & tea pairing transition');
  let ctx = createInitialContext();
  const step1 = processUserMessage('Help me write a gift card message', ctx, undefined, 'en');
  ctx = step1.nextContext;
  assert.equal(step1.reply.intent, 'GIFT_CARD_WRITING');
  assert(step1.reply.suggestedQuickReplies?.includes('Birthday wish for Mom'));

  // Follow-up specifying recipient + occasion without repeating "write card"
  const step2 = processUserMessage('for my mom on her birthday', ctx, undefined, 'en');
  ctx = step2.nextContext;
  assert.equal(step2.reply.intent, 'GIFT_CARD_WRITING', 'Follow-up after card prompt must stay in GIFT_CARD_WRITING');
  assert.equal(ctx.recipient, 'mother');
  assert.equal(ctx.occasion, 'birthday');
  const firstWarm = step2.reply.cardSuggestions![0].text;
  assert(/birthday/i.test(firstWarm) && /Mom/.test(firstWarm));

  // Style refresh produces a different variation
  const step3 = processUserMessage('Try another style', ctx, undefined, 'en');
  ctx = step3.nextContext;
  assert.equal(step3.reply.intent, 'GIFT_CARD_WRITING');
  const secondWarm = step3.reply.cardSuggestions![0].text;
  assert.notEqual(secondWarm, firstWarm, 'Try another style must cycle to a fresh card variation');
  assert(/birthday/i.test(secondWarm) && /Mom/.test(secondWarm));

  // Transition cleanly to product recommendation
  const step4 = processUserMessage('Suggest a tea to pair', ctx, undefined, 'en');
  ctx = step4.nextContext;
  assert.equal(step4.reply.intent, 'RECOMMEND_PRODUCT', 'Suggest a tea to pair must transition to RECOMMEND_PRODUCT');
  assert(step4.reply.products && step4.reply.products.length > 0);
  assertPureEnglish(step4.reply.text, 'Suggest tea to pair');
  console.log('  ✅ PASS: Multi-turn card follow-up, variation cycling & tea-pairing transition passed');

  // ------------------------------------------------------------------
  // 4. Mid-Conversation Language Switching (VI -> EN and EN -> VI)
  // ------------------------------------------------------------------
  console.log('\n▶ TEST 4: Mid-conversation language switch preserves context with ZERO mixed-language leaks');
  // 4A. VI -> EN
  let viToEnCtx = createInitialContext();
  const t1Vi = processUserMessage('Tư vấn quà tặng mẹ', viToEnCtx, undefined, 'vi');
  viToEnCtx = t1Vi.nextContext;
  assert.equal(viToEnCtx.recipient, 'mother');
  assertPureVietnamese(t1Vi.reply.text, 'VI->EN Turn 1');

  // User switches site to EN and clicks "Write a gift card note"
  const t2En = processUserMessage('Write a gift card note', viToEnCtx, undefined, 'en');
  viToEnCtx = t2En.nextContext;
  assert.equal(viToEnCtx.recipient, 'mother', 'Recipient context must survive VI -> EN switch');
  assert.equal(t2En.reply.intent, 'GIFT_CARD_WRITING');
  assert(t2En.reply.text.includes('**Mom**'), `Expected "**Mom**" after VI->EN switch, got: ${t2En.reply.text}`);
  assertPureEnglish(t2En.reply.text, 'VI->EN Turn 2');
  for (const c of t2En.reply.cardSuggestions!) {
    assert.equal(c.recipient, 'Mom');
    assertPureEnglish(c.text, 'VI->EN Card');
  }

  // 4B. EN -> VI
  let enToViCtx = createInitialContext();
  const e1En = processUserMessage('Gift for my mother', enToViCtx, undefined, 'en');
  enToViCtx = e1En.nextContext;
  assert.equal(enToViCtx.recipient, 'mother');
  assertPureEnglish(e1En.reply.text, 'EN->VI Turn 1');

  // User switches site to VI and asks to write a birthday wish
  const e2Vi = processUserMessage('Viết lời chúc sinh nhật', enToViCtx, undefined, 'vi');
  enToViCtx = e2Vi.nextContext;
  assert.equal(enToViCtx.recipient, 'mother', 'Recipient context must survive EN -> VI switch');
  assert.equal(enToViCtx.occasion, 'birthday');
  assert.equal(e2Vi.reply.intent, 'GIFT_CARD_WRITING');
  assert(e2Vi.reply.text.includes('**Mẹ**'), `Expected "**Mẹ**" after EN->VI switch, got: ${e2Vi.reply.text}`);
  assertPureVietnamese(e2Vi.reply.text, 'EN->VI Turn 2');
  for (const c of e2Vi.reply.cardSuggestions!) {
    assert.equal(c.recipient, 'Mẹ');
    assertPureVietnamese(c.text, 'EN->VI Card');
    assert(/sinh nhật/i.test(c.text) && /Mẹ/i.test(c.text));
  }
  console.log('  ✅ PASS: VI -> EN and EN -> VI switches retain context with zero mixed-language leakage');

  // ------------------------------------------------------------------
  // 5. Cross-Language Homograph Guards + Full Matrix <= 280 Chars
  // ------------------------------------------------------------------
  console.log('\n▶ TEST 5: Homograph guards & full recipient x occasion matrix (<= 280 chars)');
  assert.equal(classifyIntent('tea for me').entities.recipient, 'self');
  assert.equal(classifyIntent('clear chat').entities.flavorPreference, undefined);
  assert.equal(classifyIntent('visit mocngonhuong.com').entities.flavorPreference, undefined);

  const recipients: RecipientCategory[] = [
    'mother',
    'father',
    'parents',
    'grandparents',
    'teacher',
    'partner',
    'friend',
    'business',
    'self',
    'general',
  ];
  const occasions: OccasionCategory[] = [
    'general',
    'birthday',
    'gratitude',
    'tet',
    'teachers_day',
    'women_day',
    'vu_lan',
    'corporate',
    'family_visit',
  ];

  let totalCardsChecked = 0;
  for (const locale of ['vi', 'en'] as const) {
    for (const recipientCategory of recipients) {
      for (const occasionCategory of occasions) {
        for (const variantIndex of [0, 1]) {
          const { suggestions } = generateCardSuggestions(
            { recipientCategory, occasionCategory, variantIndex },
            locale
          );
          assert.equal(suggestions.length, 3);
          for (const s of suggestions) {
            totalCardsChecked++;
            assert(s.text.length > 0 && s.text.length <= 280, `Length violation (${s.text.length}) in ${locale}/${recipientCategory}/${occasionCategory}/${s.style}`);
            assert.equal(s.charCount, s.text.length);
            assert.equal(
              s.text.charAt(0),
              s.text.charAt(0).toUpperCase(),
              `Card must start with uppercase letter in ${locale}/${recipientCategory}/${occasionCategory}/${s.style}: ${s.text}`
            );
            if (locale === 'en') {
              assertPureEnglish(s.text, `matrix ${recipientCategory}/${occasionCategory}/${s.style}`);
            } else {
              assertPureVietnamese(s.text, `matrix ${recipientCategory}/${occasionCategory}/${s.style}`);
            }
          }
        }
      }
    }
  }
  console.log(`  ✅ PASS: All ${totalCardsChecked} generated cards across VI & EN matrix are pure-language and <= 280 chars\n`);
}

function createStaticServer(): Promise<{ server: http.Server; baseUrl: string }> {
  const mime: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
    '.json': 'application/json; charset=utf-8',
  };

  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      let filePath = path.join(DIST_DIR, reqPath === '/' ? 'index.html' : reqPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function runPlaywrightE2E() {
  const toolsRoot = process.env.MNH_TOOLS_ROOT || '/tmp/mnh-visual-tools';
  const pwPath = path.join(toolsRoot, 'node_modules/playwright');
  if (!fs.existsSync(pwPath)) {
    throw new Error(`Playwright not found at ${pwPath}. Install or set MNH_TOOLS_ROOT.`);
  }
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    throw new Error('dist/index.html not found. Run npm run build first.');
  }

  console.log('====================================================================');
  console.log('🌐 MỘC NGÔN HƯƠNG — PLAYWRIGHT DESKTOP & MOBILE CHATBOT E2E SUITE');
  console.log('====================================================================\n');

  const { chromium } = require(pwPath);
  const { server, baseUrl } = await createStaticServer();

  const launchOpts: any = { headless: true };
  const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (fs.existsSync(chromePath)) {
    launchOpts.executablePath = chromePath;
  }

  const browser = await chromium.launch(launchOpts);
  try {
    // ------------------------------------------------------------------
    // Desktop 1440x900 Full Bilingual E2E
    // ------------------------------------------------------------------
    console.log('▶ E2E 1: Desktop (1440x900) — VI & EN quick replies, 5 EN prompts, Copy, Use in Gift Card & Mid-Chat Switch');
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    });
    const page = await desktopCtx.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', (e: any) => pageErrors.push(e?.message || String(e)));

    // 1. Open in VI -> verify "Hỗ trợ viết lời chúc" -> click it -> test Copy & Use on Gift Card
    await page.goto(`${baseUrl}/#/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: /Mở trợ lý tư vấn trà trực tuyến/i }).click();
    await page.waitForTimeout(200);

    const chatPanel = page.locator('#chat-panel');
    await chatPanel.getByRole('button', { name: 'Hỗ trợ viết lời chúc' }).waitFor({ state: 'visible' });
    await chatPanel.getByRole('button', { name: 'Hỗ trợ viết lời chúc' }).click();
    await page.waitForTimeout(550);

    const viCardText = await chatPanel.innerText();
    assert(viCardText.includes('Ấm áp & Gần gũi') && viCardText.includes('Trang trọng & Kính cẩn') && viCardText.includes('Ngắn gọn & Súc tích'));

    // Click Copy on first VI card
    await chatPanel.getByRole('button', { name: 'Sao chép' }).first().click();
    await page.waitForTimeout(150);
    assert((await chatPanel.innerText()).includes('✓ Đã sao chép'), 'VI Copy button must confirm copied state');

    // Reset conversation in VI -> verify "Hỗ trợ viết lời chúc" reappears
    await chatPanel.getByRole('button', { name: /Làm mới cuộc trò chuyện/i }).click();
    await page.waitForTimeout(150);
    await chatPanel.getByRole('button', { name: 'Hỗ trợ viết lời chúc' }).waitFor({ state: 'visible' });

    // Switch untouched reset panel to EN -> verify reset bubble & quick reply update to EN immediately!
    await page.click('[data-testid="header-language-switcher"]');
    await page.click('[data-testid="language-option-en"]');
    await page.waitForTimeout(250);
    await chatPanel.getByRole('button', { name: 'Help me write a gift card message' }).waitFor({ state: 'visible' });
    assertPureEnglish(await chatPanel.innerText(), 'Desktop reset-panel VI->EN');

    // Test EN fallback includes "Help me write a gift card message"
    const input = chatPanel.locator('input[type="text"]');
    await input.fill('zxqwy blabla unknown phrase');
    await chatPanel.getByRole('button', { name: /Send message/i }).click();
    await page.waitForTimeout(550);
    const fallbackButtons = chatPanel.getByRole('button', { name: 'Help me write a gift card message' });
    assert((await fallbackButtons.count()) >= 2, 'EN fallback bubble must display "Help me write a gift card message" quick reply');

    // Test all 5 required English queries cleanly (resetting between queries so each is isolated)
    const requiredEnQueries = [
      { q: 'Write a gift card message.', expectRegex: /Warm & Heartfelt/i },
      { q: 'Help me write a birthday wish.', expectRegex: /Happy birthday|birthday/i },
      { q: 'Write a greeting card for my mother.', expectRegex: /Mom/ },
      { q: 'Write a gift card note.', expectRegex: /Brief & Sweet/i },
      { q: 'Help me write a thank-you message.', expectRegex: /thank|gratitude|appreciation/i },
    ];

    for (const item of requiredEnQueries) {
      await chatPanel.getByRole('button', { name: /Reset conversation/i }).click();
      await page.waitForTimeout(120);
      await input.fill(item.q);
      await chatPanel.getByRole('button', { name: /Send message/i }).click();
      await page.waitForTimeout(550);
      const panelText = await chatPanel.innerText();
      assert(panelText.includes('Warm & Heartfelt'), `"${item.q}" missing Warm & Heartfelt style`);
      assert(panelText.includes('Formal & Gracious'), `"${item.q}" missing Formal & Gracious style`);
      assert(panelText.includes('Brief & Sweet'), `"${item.q}" missing Brief & Sweet style`);
      assert(item.expectRegex.test(panelText), `"${item.q}" response did not match ${item.expectRegex}:\n${panelText}`);
      assertPureEnglish(panelText, `Desktop EN "${item.q}"`);
    }

    // Test Copy & "Use in Gift Card →" in EN (on last query, switch to mother card first)
    await chatPanel.getByRole('button', { name: /Reset conversation/i }).click();
    await page.waitForTimeout(120);
    await input.fill('Write a greeting card for my mother.');
    await chatPanel.getByRole('button', { name: /Send message/i }).click();
    await page.waitForTimeout(550);

    await chatPanel.getByRole('button', { name: /^Copy$/ }).first().click();
    await page.waitForTimeout(150);
    assert((await chatPanel.innerText()).includes('✓ Copied'), 'EN Copy button must confirm copied state');

    await chatPanel.getByRole('button', { name: /Use in Gift Card/i }).first().click();
    await page.waitForTimeout(350);
    assert(page.url().includes('#/chon-qua'), `Expected redirect to Gift Studio (#/chon-qua), got ${page.url()}`);
    assert(page.url().includes('buoc=4'), `Expected Gift Studio Step 4 in hash URL, got ${page.url()}`);
    const recipientVal = await page.locator('#gift-recipient').inputValue();
    const messageVal = await page.locator('#gift-message').inputValue();
    assert.equal(recipientVal, 'Mom', `Expected #gift-recipient to be "Mom", got "${recipientVal}"`);
    assert(
      messageVal.length > 20 && /Mom/i.test(messageVal),
      `Expected #gift-message to contain the transferred EN card text, got "${messageVal}"`
    );

    // Mid-conversation language switch E2E: VI -> EN -> VI
    await page.goto(`${baseUrl}/?lang=vi#/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: /Mở trợ lý tư vấn trà trực tuyến/i }).click();
    await page.waitForTimeout(200);
    await chatPanel.getByRole('button', { name: /Làm mới cuộc trò chuyện/i }).click();
    await page.waitForTimeout(120);

    await chatPanel.getByRole('button', { name: 'Tư vấn quà tặng mẹ' }).click();
    await page.waitForTimeout(550);
    assert((await chatPanel.innerText()).includes('289.000'));

    // Switch mid-conversation from VI -> EN
    await page.click('[data-testid="header-language-switcher"]');
    await page.click('[data-testid="language-option-en"]');
    await page.waitForTimeout(250);

    // Quick reply chip on previous bot bubble should now be localized in English!
    await chatPanel.getByRole('button', { name: 'Write a gift card note' }).waitFor({ state: 'visible' });
    await chatPanel.getByRole('button', { name: 'Write a gift card note' }).click();
    await page.waitForTimeout(550);

    const lastBotBubbleEn = await chatPanel.locator('.chat-message').last().innerText();
    assert(lastBotBubbleEn.includes('Mom'), `Mid-chat VI->EN card must retain mother context as "Mom":\n${lastBotBubbleEn}`);
    assert(lastBotBubbleEn.includes('Warm & Heartfelt'), 'Mid-chat VI->EN must render 3 EN card styles');
    assertPureEnglish(lastBotBubbleEn, 'Mid-chat VI->EN latest bot reply');

    // Switch back EN -> VI mid-conversation and click localized chip "Đổi kiểu lời chúc"
    await page.click('[data-testid="header-language-switcher"]');
    await page.click('[data-testid="language-option-vi"]');
    await page.waitForTimeout(250);
    await chatPanel.getByRole('button', { name: 'Đổi kiểu lời chúc' }).waitFor({ state: 'visible' });
    await chatPanel.getByRole('button', { name: 'Đổi kiểu lời chúc' }).click();
    await page.waitForTimeout(550);

    const lastBotBubbleVi = await chatPanel.locator('.chat-message').last().innerText();
    assert(lastBotBubbleVi.includes('Mẹ'), `Mid-chat EN->VI card must retain mother context as "Mẹ":\n${lastBotBubbleVi}`);
    assert(lastBotBubbleVi.includes('Ấm áp & Gần gũi'), 'Mid-chat EN->VI must render 3 VI card styles');
    assertPureVietnamese(lastBotBubbleVi, 'Mid-chat EN->VI latest bot reply');

    assert.equal(pageErrors.length, 0, `Desktop page errors: ${pageErrors.join('; ')}`);
    await desktopCtx.close();
    console.log('  ✅ PASS: Desktop (1440x900) VI/EN greeting card flow & mid-chat switch passed with 0 errors');

    // ------------------------------------------------------------------
    // Mobile 390x844 Full Bilingual E2E
    // ------------------------------------------------------------------
    console.log('\n▶ E2E 2: Mobile (390x844) — Layout fit, EN quick reply, birthday card & VI/EN toggle');
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    const mPage = await mobileCtx.newPage();
    const mErrors: string[] = [];
    mPage.on('pageerror', (e: any) => mErrors.push(e?.message || String(e)));

    await mPage.goto(`${baseUrl}/?lang=en#/`, { waitUntil: 'networkidle' });
    await mPage.waitForTimeout(250);
    await mPage.getByRole('button', { name: /Open Mộc Ngôn Hương online tea advisor/i }).click();
    await mPage.waitForTimeout(250);

    const mPanel = mPage.locator('#chat-panel');
    const box = await mPanel.boundingBox();
    assert(box && box.x >= 0 && box.x + box.width <= 391, `Mobile chat panel overflows viewport: ${JSON.stringify(box)}`);
    const overflow = await mPage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert(overflow <= 1, `Mobile horizontal overflow detected: ${overflow}px`);

    await mPanel.getByRole('button', { name: 'Help me write a gift card message' }).click();
    await mPage.waitForTimeout(550);
    await mPanel.getByRole('button', { name: 'Birthday wish for Mom' }).click();
    await mPage.waitForTimeout(550);

    const mobileReply = await mPanel.locator('.chat-message').last().innerText();
    assert(/birthday/i.test(mobileReply) && /Mom/.test(mobileReply), `Mobile EN birthday wish for Mom failed:\n${mobileReply}`);
    assertPureEnglish(mobileReply, 'Mobile EN birthday wish for Mom');

    assert.equal(mErrors.length, 0, `Mobile page errors: ${mErrors.join('; ')}`);
    await mobileCtx.close();
    console.log('  ✅ PASS: Mobile (390x844) chatbot layout, quick replies & card writing passed with 0 errors\n');
  } finally {
    await browser.close();
    server.close();
  }
}

async function main() {
  runUnitTests();
  if (!process.argv.includes('--unit-only')) {
    await runPlaywrightE2E();
  }
  console.log('====================================================================');
  console.log('🎉 ALL BILINGUAL CHATBOT UNIT & E2E TESTS PASSED 100%!');
  console.log('====================================================================');
}

main().catch((err) => {
  console.error('❌ BILINGUAL CHATBOT TEST FAILED:', err);
  process.exit(1);
});

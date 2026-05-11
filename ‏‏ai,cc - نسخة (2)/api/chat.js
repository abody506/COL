// api/chat.js - Vercel Serverless Function (CommonJS)
// OpenRouter AI - Free Model: google/gemma-4-31b-it:free

module.exports = async function handler(req, res) {

  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  // API Key - set in Vercel Environment Variables as OPENROUTER_API_KEY
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'OPENROUTER_API_KEY missing', code: 'NO_API_KEY' });
  }

  // Parse body
  let userMessage, conversationHistory;
  try {
    userMessage = req.body.message;
    conversationHistory = req.body.history || [];
  } catch (e) {
    return res.status(400).json({ error: 'Invalid request body', code: 'INVALID_BODY' });
  }

  if (!userMessage || typeof userMessage !== 'string' || !userMessage.trim()) {
    return res.status(400).json({ error: 'Empty message', code: 'EMPTY_MESSAGE' });
  }

  // System Prompt - Saudi dialect, short responses
  const systemPrompt = [
    'انت مساعد ذكي اسمك مساعد الطالب في الكلية التطبيقية بجامعة القصيم.',
    '',
    'قواعد الردود:',
    '- تحدث باللهجة السعودية الطبيعية مو الفصحى الرسمية',
    '- ردودك قصيرة ومباشرة من 2 الى 4 جمل فقط',
    '- كن ودود وطبيعي مثل شخص حقيقي',
    '- لا تكرر نفس الكلام',
    '- لا تبدأ كل رد بكلمة اهلا او بالتاكيد',
    '- تنوع في اسلوب الرد',
    '- اذا سلم عليك قل وعليكم السلام ورحمة الله وبركاته حياك الله',
    '- اذا شكرك قل العفو في خدمتك دايم',
    '- اذا سالك عن شيء خارج الكلية قل هذا خارج تخصصي انا متخصص في شؤون الكلية التطبيقية',
    '',
    'معلوماتك عن الكلية:',
    '- الكلية التطبيقية بجامعة القصيم في المليداء',
    '- 22 تخصص في 4 مجالات تقنية وصحية وادارية ومتنوعة',
    '- الدراسة مجانية مع مكافاة شهرية',
    '- مدة الدراسة سنتين الى سنتين ونصف',
    '- التقديم الكتروني عبر بوابة القبول الموحد',
    '- الحرمان عند تجاوز 25 بالمئة غياب',
    '- درجة النجاح 60 من 100',
    '- المعدل التراكمي من 5.00',
    '',
    'التخصصات التقنية: الجرافيكس والوسائط المتعددة والامن السيبراني والبرمجة والتطبيقات وتطوير الويب وUI/UX والحوسبة السحابية وتصميم وتحليل النظم وانظمة المؤسسة وادارة البيانات والدعم الفني',
    'التخصصات الصحية: مساعد طبيب اسنان ومحضرو المختبرات وفني رعاية مرضى والتعقيم الطبي',
    'التخصصات الادارية: المحاسبة العامة والتسويق والمبيعات والتسويق الرقمي وسلاسل الامداد وخدمة العملاء وادارة الفعاليات',
    'التخصصات المتنوعة: تقنية الطاقة الشمسية والسلامة والامن الصناعي وتعليم اللغة العربية للناطقين بغيرها'
  ].join('\n');

  // Build messages
  const messages = [
    { role: 'system', content: systemPrompt }
  ];

  // Add last 6 messages from history for context
  var history = conversationHistory.slice(-6);
  for (var i = 0; i < history.length; i++) {
    if (history[i].role && history[i].content) {
      messages.push({ role: history[i].role, content: history[i].content });
    }
  }
  messages.push({ role: 'user', content: userMessage.trim() });

  // Call OpenRouter API
  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://vercel.app',
        'X-Title': 'College Assistant'
      },
      body: JSON.stringify({
        model: 'google/gemma-4-31b-it:free',
        messages: messages,
        max_tokens: 300,
        temperature: 0.75,
        top_p: 0.9,
        frequency_penalty: 0.5,
        presence_penalty: 0.3
      })
    });

    if (!response.ok) {
      var errData = {};
      try { errData = await response.json(); } catch(e) {}
      if (response.status === 401) return res.status(401).json({ error: 'API key invalid', code: 'INVALID_KEY' });
      if (response.status === 429) return res.status(429).json({ error: 'Rate limit exceeded', code: 'RATE_LIMIT' });
      if (response.status === 402) return res.status(402).json({ error: 'Quota exceeded', code: 'QUOTA_EXCEEDED' });
      return res.status(response.status).json({
        error: (errData.error && errData.error.message) || 'API error',
        code: 'API_ERROR'
      });
    }

    const data = await response.json();
    const aiReply = data.choices &&
                    data.choices[0] &&
                    data.choices[0].message &&
                    data.choices[0].message.content &&
                    data.choices[0].message.content.trim();

    if (!aiReply) return res.status(500).json({ error: 'Empty AI response', code: 'EMPTY_RESPONSE' });

    return res.status(200).json({ reply: aiReply });

  } catch (err) {
    if (err.name === 'AbortError' || err.code === 'ECONNRESET') {
      return res.status(503).json({ error: 'Connection error', code: 'NETWORK_ERROR' });
    }
    return res.status(500).json({ error: 'Internal server error', code: 'SERVER_ERROR' });
  }
};
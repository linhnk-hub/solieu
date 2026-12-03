import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

const ALLOWED_DEPARTMENTS = [
  'BGĐ',
  'Phòng KH',
  'Phòng KTNQ',
  'Chi bộ',
  'Đảng viên',
  'Đoàn TN',
  'Công đoàn BP',
  'Toàn thể CBNV',
];

const getGeminiClient = () => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.options('/api/ai/suggest-directive', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.sendStatus(204);
  });

  app.post('/api/ai/suggest-directive', async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Chưa tìm thấy GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra cấu hình khóa API trong Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as {
      reportDate?: string;
      titleLine?: string;
      summaryMetrics?: Record<string, unknown>;
      tomTatSummary?: Array<{
        chiTieu: string;
        ngayHomNay: number;
        khNamNay: number;
        soKeHoachNamPct: number;
        soDauThangAbs: number;
        soDauNamPct: number;
      }>;
      existingTitles?: string[];
      topicHint?: string;
      departmentHint?: string;
    };

    const promptPayload = {
      reportDate: body.reportDate || '',
      titleLine: body.titleLine || '',
      summaryMetrics: body.summaryMetrics || {},
      keyIndicators: Array.isArray(body.tomTatSummary) ? body.tomTatSummary.slice(0, 15) : [],
      existingDirectives: Array.isArray(body.existingTitles) ? body.existingTitles.slice(0, 10) : [],
      topicHint: body.topicHint || '',
      departmentHint: body.departmentHint || '',
    };

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Dựa trên số liệu điều hành thực tế dưới đây, hãy phân tích điểm nghẽn/cơ hội nổi bật nhất và đề xuất 1 định hướng chỉ đạo điều hành cụ thể, khả thi:

${JSON.stringify(promptPayload, null, 2)}`,
        config: {
          systemInstruction:
            'Bạn là chuyên gia phân tích tài chính và điều hành ngân hàng thương mại Việt Nam. Hãy phân tích chính xác số liệu thực tế đầu vào (triệu đồng, tỷ lệ %), tránh bịa đặt số liệu không có trong dữ liệu cung cấp. Trả lời bằng tiếng Việt trang trọng, ngắn gọn, đi thẳng vào định lượng và hành động. Trường assignedUnit bắt buộc là một trong các giá trị chính xác: BGĐ, Phòng KH, Phòng KTNQ, Chi bộ, Đảng viên, Đoàn TN, Công đoàn BP, Toàn thể CBNV. Trường deadline phải theo định dạng dd/MM/yyyy.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Tiêu đề ngắn gọn, rõ trọng tâm của định hướng điều hành.',
              },
              codeRef: {
                type: Type.STRING,
                description: 'Tên ngắn hoặc mã nhóm chỉ tiêu liên quan (ví dụ: Nguồn vốn, Dư nợ, Thu dịch vụ).',
              },
              pillar: {
                type: Type.STRING,
                description: 'Trụ cột điều hành chính.',
              },
              currentDiagnosis: {
                type: Type.STRING,
                description: 'Chẩn đoán thực trạng dựa trực tiếp vào số liệu đầu vào (2-3 câu).',
              },
              quantitativeTarget: {
                type: Type.STRING,
                description: 'Mục tiêu định lượng cần đạt (1-2 câu có con số rõ ràng).',
              },
              actionPlan: {
                type: Type.STRING,
                description: 'Giải pháp triển khai cụ thể cho bộ phận phụ trách (2-3 câu).',
              },
              assignedUnit: {
                type: Type.STRING,
                description:
                  'Một trong các giá trị: BGĐ, Phòng KH, Phòng KTNQ, Chi bộ, Đảng viên, Đoàn TN, Công đoàn BP, Toàn thể CBNV.',
              },
              deadline: {
                type: Type.STRING,
                description: 'Thời hạn thực hiện theo định dạng dd/MM/yyyy.',
              },
            },
            required: [
              'title',
              'codeRef',
              'pillar',
              'currentDiagnosis',
              'quantitativeTarget',
              'actionPlan',
              'assignedUnit',
              'deadline',
            ],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as Record<string, string>;
      const chosenDept = ALLOWED_DEPARTMENTS.includes(parsed.assignedUnit)
        ? parsed.assignedUnit
        : body.departmentHint && ALLOWED_DEPARTMENTS.includes(body.departmentHint)
          ? body.departmentHint
          : 'Phòng KH';

      const deadlineMatch = String(parsed.deadline || '').match(/\d{2}\/\d{2}\/\d{4}/);

      res.json({
        title: String(parsed.title || '').trim(),
        codeRef: String(parsed.codeRef || 'Kinh doanh').trim(),
        pillar: String(parsed.pillar || 'Điều hành trọng tâm').trim(),
        currentDiagnosis: String(parsed.currentDiagnosis || '').trim(),
        quantitativeTarget: String(parsed.quantitativeTarget || '').trim(),
        actionPlan: String(parsed.actionPlan || '').trim(),
        assignedUnit: chosenDept,
        deadline: deadlineMatch ? deadlineMatch[0] : '31/12/2026',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const lower = msg.toLowerCase();
      if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
        res.status(403).json({
          error:
            'Khóa GEMINI_API_KEY không hợp lệ hoặc chưa được cấp quyền. Vui lòng kiểm tra Settings > Secrets.',
        });
        return;
      }
      if (lower.includes('resource_exhausted') || lower.includes('429')) {
        res.status(429).json({
          error: 'Hệ thống AI đang quá tải tạm thời. Vui lòng thử lại sau ít phút.',
        });
        return;
      }
      res.status(500).json({
        error: `Không thể phân tích AI vào lúc này: ${msg}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

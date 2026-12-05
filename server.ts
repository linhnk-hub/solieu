import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

const ALLOWED_DEPARTMENTS = [
  'BGĐ',
  '2 phòng nghiệp vụ',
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
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '2mb' }));

  const handleAiError = (err: unknown, res: express.Response) => {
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
  };

  interface AiAnalysisRequestBody {
    reportDate?: string;
    titleLine?: string;
    expectedYearProgressPct?: number;
    expectedQuarterProgressPct?: number;
    summaryMetrics?: Record<string, unknown>;
    tomTatSummary?: Array<{
      stt?: number;
      chiTieu: string;
      unit?: string;
      ngayHomNay: number;
      khThangNay?: number;
      khQuyNay?: number;
      khNamNay: number;
      soKeHoachQuyPct?: number;
      soKeHoachNamPct: number;
      soDauThangAbs: number;
      soDauNamAbs?: number;
      soDauNamPct: number;
      thNamTruoc?: number;
    }>;
    detailSignals?: Record<string, unknown>;
    plannerTargets?: Record<string, unknown>;
    existingTitles?: string[];
    excludedDirectives?: Array<{ title?: string; codeRef?: string; pillar?: string }>;
    topicHint?: string;
    departmentHint?: string;
    requestedCount?: number;
  }

  const normalizeDirectiveOutput = (
    parsed: Record<string, unknown>,
    departmentHint?: string
  ) => {
    const rawDept = String(parsed.assignedUnit || '').trim();
    const chosenDept = ALLOWED_DEPARTMENTS.includes(rawDept)
      ? rawDept
      : departmentHint && ALLOWED_DEPARTMENTS.includes(departmentHint)
        ? departmentHint
        : 'Phòng KH';
    const deadlineMatch = String(parsed.deadline || '').match(/\d{2}\/\d{2}\/\d{4}/);

    return {
      title: String(parsed.title || '').trim(),
      codeRef: String(parsed.codeRef || 'Kinh doanh').trim(),
      pillar: String(parsed.pillar || 'Điều hành trọng tâm').trim(),
      currentDiagnosis: String(parsed.currentDiagnosis || '').trim(),
      quantitativeTarget: String(parsed.quantitativeTarget || '').trim(),
      actionPlan: String(parsed.actionPlan || '').trim(),
      assignedUnit: chosenDept,
      deadline: deadlineMatch ? deadlineMatch[0] : '31/12/2026',
    };
  };

  const buildPromptPayload = (body: AiAnalysisRequestBody) => ({
    reportDate: body.reportDate || '',
    titleLine: body.titleLine || '',
    expectedYearProgressPct: body.expectedYearProgressPct ?? null,
    expectedQuarterProgressPct: body.expectedQuarterProgressPct ?? null,
    summaryMetrics: body.summaryMetrics || {},
    keyIndicators: Array.isArray(body.tomTatSummary) ? body.tomTatSummary : [],
    detailSignals: body.detailSignals || {},
    plannerTargets: body.plannerTargets || {},
    excludedDirectives: Array.isArray(body.excludedDirectives)
      ? body.excludedDirectives.slice(0, 30)
      : (Array.isArray(body.existingTitles) ? body.existingTitles : []).map((title) => ({ title })),
    topicHint: body.topicHint || '',
    departmentHint: body.departmentHint || '',
  });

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

    const body = (req.body || {}) as AiAnalysisRequestBody;
    const promptPayload = buildPromptPayload(body);

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Hãy rà soát toàn diện các chỉ tiêu kế hoạch được giao (tháng/quý/năm), tiến độ thực hiện thực tế so với tiến độ thời gian (${body.expectedYearProgressPct ?? 'N/A'}% năm), các chỉ tiêu cảnh báo sớm (ĐCVNB VNĐ, BĐS KHCN, Nợ nhóm 2, Nợ xấu) và các chỉ tiêu chi tiết (CASA, Tiền gửi trực tuyến, Cơ cấu dư nợ NNNT/Pháp nhân/Cá nhân, Thu dịch vụ, Thu nợ XLRR, Dự phòng rủi ro, CLTC sau TLDP, Số lượng khách hàng TG/TV, Tồn quỹ, Năng suất CBNV/CBTD).

QUY TẮC QUAN TRỌNG:
1. TUYỆT ĐỐI KHÔNG lặp lại chủ đề, trụ cột hoặc nội dung đã có trong "excludedDirectives". Nếu đã có định hướng về Dư nợ hoặc CLTC/Tài chính, phải chuyển sang phân tích chỉ tiêu/cảnh báo/nhóm khách hàng khác chưa được đề xuất (ví dụ: Nguồn vốn & CASA, Hạn mức ĐCVNB VNĐ, Dư nợ BĐS KHCN, Nợ xấu & Nợ nhóm 2, Thu nợ XLRR, Thu dịch vụ & Ngân hàng số, Khách hàng TG/TV & Pháp nhân, Năng suất CBNV/CBTD & Tồn quỹ...).
2. Chỉ sử dụng số liệu thực tế có trong JSON đầu vào, không bịa số liệu.

Dữ liệu điều hành:
${JSON.stringify(promptPayload, null, 2)}`,
        config: {
          systemInstruction:
            'Bạn là chuyên gia phân tích tài chính và điều hành ngân hàng thương mại Việt Nam (Agribank). Hãy phân tích chính xác số liệu thực tế đầu vào (triệu đồng, tỷ lệ %, khách hàng), so sánh tiến độ thực hiện với kế hoạch tháng/quý/năm và tiến độ thời gian để đề xuất 1 định hướng chỉ đạo điều hành MỚI, không trùng lặp với danh sách đã loại trừ. Trả lời bằng tiếng Việt trang trọng, ngắn gọn, đi thẳng vào định lượng và hành động. Trường assignedUnit bắt buộc là một trong: BGĐ, 2 phòng nghiệp vụ, Phòng KH, Phòng KTNQ, Chi bộ, Đảng viên, Đoàn TN, Công đoàn BP, Toàn thể CBNV. Trường deadline theo định dạng dd/MM/yyyy.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Tiêu đề ngắn gọn, rõ trọng tâm của định hướng điều hành mới.',
              },
              codeRef: {
                type: Type.STRING,
                description: 'Tên ngắn nhóm chỉ tiêu liên quan (ví dụ: Nguồn vốn, ĐCVNB & CASA, Dư nợ, BĐS KHCN, Nợ xấu - Nhóm 2, Thu nợ XLRR, Dịch vụ, Tài chính, Khách hàng, Tồn quỹ & Nhân sự).',
              },
              pillar: {
                type: Type.STRING,
                description: 'Trụ cột điều hành chính.',
              },
              currentDiagnosis: {
                type: Type.STRING,
                description: 'Ghi nhận thực trạng và tiến độ so với kế hoạch từ số liệu đầu vào (2-3 câu).',
              },
              quantitativeTarget: {
                type: Type.STRING,
                description: 'Mục tiêu định lượng cần đạt cụ thể theo số liệu còn lại (1-2 câu).',
              },
              actionPlan: {
                type: Type.STRING,
                description: 'Phương hướng, giải pháp triển khai cụ thể cho bộ phận phụ trách (2-3 câu).',
              },
              assignedUnit: {
                type: Type.STRING,
                description:
                  'Một trong các giá trị: BGĐ, 2 phòng nghiệp vụ, Phòng KH, Phòng KTNQ, Chi bộ, Đảng viên, Đoàn TN, Công đoàn BP, Toàn thể CBNV.',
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
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json(normalizeDirectiveOutput(parsed, body.departmentHint));
    } catch (err: unknown) {
      handleAiError(err, res);
    }
  });

  app.options('/api/ai/analyze-directives', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.sendStatus(204);
  });

  app.post('/api/ai/analyze-directives', async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Chưa tìm thấy GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra cấu hình khóa API trong Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as AiAnalysisRequestBody;
    const promptPayload = buildPromptPayload(body);
    const requestedCount = Math.min(8, Math.max(5, Number(body.requestedCount) || 6));

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Hãy tự rà soát toàn bộ số liệu kế hoạch được giao, tiến độ thực hiện đến ngày ${body.reportDate || ''}, tiến độ thời gian (${body.expectedYearProgressPct ?? 'N/A'}% năm), các chỉ tiêu cảnh báo sớm và số liệu chi tiết của Chi nhánh để đưa ra đánh giá tổng quan và đề xuất đúng ${requestedCount} định hướng, giải pháp điều hành ĐA DẠNG trên nhiều mảng nghiệp vụ khác nhau (mỗi định hướng một trụ cột/nhóm chỉ tiêu khác nhau, không trùng lặp với "excludedDirectives"):
- Huy động nguồn vốn & tối ưu chi phí (CASA, Tiền gửi trực tuyến, VHĐ dân cư/TCKT)
- Kiểm soát hạn mức ĐCVNB VNĐ & cân đối thanh khoản
- Tăng trưởng tín dụng an toàn, phát triển dư nợ pháp nhân/cá nhân & kiểm soát cơ cấu BĐS KHCN
- Quản trị chất lượng tín dụng (nợ xấu, nợ nhóm 2) & thu hồi nợ XLRR / trích lập DPRR
- Phát triển thu dịch vụ & bán chéo ngân hàng số
- Hoàn thành CLTC sau TLDP (tăng thu lãi, kiểm soát chi phí)
- Phát triển khách hàng tiền gửi / tiền vay & nâng cao năng suất CBNV, CBTD

Dữ liệu thực tế:
${JSON.stringify(promptPayload, null, 2)}`,
        config: {
          systemInstruction:
            'Bạn là chuyên gia phân tích tài chính và điều hành ngân hàng thương mại Việt Nam (Agribank). Chỉ sử dụng số liệu có trong dữ liệu đầu vào. Phản hồi bằng tiếng Việt ngắn gọn, súc tích, định lượng rõ ràng và giải pháp khả thi cho từng bộ phận. Mỗi định hướng trong mảng directives phải thuộc một nhóm chỉ tiêu riêng biệt. assignedUnit bắt buộc thuộc: BGĐ, 2 phòng nghiệp vụ, Phòng KH, Phòng KTNQ, Chi bộ, Đảng viên, Đoàn TN, Công đoàn BP, Toàn thể CBNV. deadline theo định dạng dd/MM/yyyy.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summaryObservation: {
                type: Type.STRING,
                description: 'Nhận định tổng hợp ngắn gọn (2-3 câu) về tiến độ hoàn thành kế hoạch và các điểm cần tập trung điều hành.',
              },
              directives: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    codeRef: { type: Type.STRING },
                    pillar: { type: Type.STRING },
                    currentDiagnosis: { type: Type.STRING },
                    quantitativeTarget: { type: Type.STRING },
                    actionPlan: { type: Type.STRING },
                    assignedUnit: { type: Type.STRING },
                    deadline: { type: Type.STRING },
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
            },
            required: ['summaryObservation', 'directives'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        summaryObservation?: string;
        directives?: Array<Record<string, unknown>>;
      };

      const normalizedList = Array.isArray(parsed.directives)
        ? parsed.directives
            .map((item) => normalizeDirectiveOutput(item, body.departmentHint))
            .filter((item) => item.title.length > 0)
        : [];

      res.json({
        summaryObservation: String(parsed.summaryObservation || '').trim(),
        directives: normalizedList,
      });
    } catch (err: unknown) {
      handleAiError(err, res);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(disableHmr
          ? { hmr: false, ws: false }
          : { ws: { server: httpServer } }),
      },
      appType: 'spa',
      plugins: disableHmr
        ? [
            {
              name: 'disable-vite-client-ws-when-hmr-off',
              enforce: 'post',
              transform(code, id) {
                const normalized = id.replace(/\\/g, '/');
                if (normalized.endsWith('/vite/dist/client/client.mjs')) {
                  return code.replace(
                    'transport.connect(createHMRHandler(handleMessage));',
                    '/* HMR disabled via DISABLE_HMR=true */'
                  );
                }
              },
            },
          ]
        : [],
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
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

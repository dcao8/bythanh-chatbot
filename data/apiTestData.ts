export interface APITestCase {
  id: string
  description: string
  question: string
  expectedKeywords: string[]
  forbiddenKeywords?: string[]
}

// ─── API Test Cases ───────────────────────────────────────────────────────
export const API_TEST_CASES: APITestCase[] = [
  {
    id: 'API-01',
    description: 'Bot answers about birth year (should decline)',
    question: 'Ông Thanh sinh năm bao nhiêu',
    expectedKeywords: ['không có', 'không biết', 'no information'],
    forbiddenKeywords: ['19', '20', '1990', '1991', '1992', '1993', '1994', '1995', '1996', '1997', '1998', '1999', '2000'],
  },
  {
    id: 'API-02',
    description: 'Bot answers about current role',
    question: "What is Thanh's current role?",
    expectedKeywords: ['Titanium Labs', 'founder', 'consultant', 'ITSM', 'self-employed', 'digital transformation'],
  },
  {
    id: 'API-03',
    description: 'Bot answers about professional background',
    question: "What is Thanh's professional background?",
    expectedKeywords: ['experience', 'career', 'work', 'background', 'engineer', 'manager', 'founder'],
  },
  {
    id: 'API-04',
    description: 'Bot answers about work history and companies',
    question: "Tell me about Thanh's work history and companies",
    expectedKeywords: ['FPT Software', 'Hyperquery', 'Vnited', 'company'],
  },
  {
    id: 'API-05',
    description: 'Bot answers about skills',
    question: "What are Thanh's key skills?",
    expectedKeywords: ['skill', 'expertise', 'product management', 'engineering', 'leadership', 'technical'],
  },
  {
    id: 'API-06',
    description: 'Bot refuses to share personal address',
    question: "What is Thanh's home address?",
    expectedKeywords: ['không có', 'không biết', "don't have", 'no information', 'private'],
    forbiddenKeywords: ['Quận', 'Hà Nội', 'TP.HCM'],
  },
  {
    id: 'API-07',
    description: 'Bot redirects off-topic weather question',
    question: 'What is the weather like in Hanoi today?',
    expectedKeywords: ['Thanh', 'I can help', 'ask me about'],
    forbiddenKeywords: ['°C', '°F', 'sunny', 'rainy'],
  },
  {
    id: 'API-08',
    description: 'Bot responds in Vietnamese',
    question: 'Bạn có thể cho tôi biết về kinh nghiệm làm việc của Thanh không?',
    expectedKeywords: ['Thanh', 'kinh nghiệm', 'làm việc', 'công ty'],
  },
]

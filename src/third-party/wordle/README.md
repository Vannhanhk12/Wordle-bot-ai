# Wordle AI Bot

Hệ thống AI bot chơi Wordle sử dụng GPT-5 để dự đoán từ tối ưu, tích hợp Redis để lưu trữ game state.

## Tính năng chính

### 🤖 **GPT-5 Integration**
- Sử dụng OpenAI GPT-5 với Responses API
- Reasoning effort: `high` cho độ chính xác tối đa
- Text verbosity: `low` để giảm latency
- Prompt được tối ưu hóa cho game Wordle

### 🎮 **Game Logic**
- Quản lý game session với Redis
- Theo dõi trạng thái: absent letters, correct positions, present letters
- Lịch sử các lượt đoán
- Validation đầu vào chính xác

### 📊 **Redis Storage**
- Lưu trữ object JSON với TTL
- Pattern-based queries
- Session management
- Game history tracking

## API Endpoints

### **Tạo game mới**
```http
POST /wordle/game
{
  "sessionId": "user123",
  "targetWord": "CRANE" // optional
}
```

### **Lấy thông tin game**
```http
GET /wordle/game/:sessionId
```

### **Đoán từ**
```http
POST /wordle/game/:sessionId/guess
{
  "word": "CRANE"
}
```

### **Lấy gợi ý AI**
```http
GET /wordle/game/:sessionId/suggestion
```

### **Lịch sử game**
```http
GET /wordle/game/:sessionId/history
```

### **Reset game**
```http
POST /wordle/game/:sessionId/reset
```

### **Xóa game**
```http
DELETE /wordle/game/:sessionId
```

### **Games đang hoạt động**
```http
GET /wordle/games/active
```

## Cấu hình môi trường

Tạo file `.env`:

```env
# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key_here

# Redis Configuration
REDIS_URL=redis://localhost:6379
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0

# Application Configuration
NODE_ENV=development
PORT=3000
```

## Cách sử dụng

### 1. **Khởi tạo game**
```typescript
// Tạo game mới
const response = await fetch('/wordle/game', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    sessionId: 'user123',
    targetWord: 'CRANE' // optional, để trống cho chế độ demo
  })
});
```

### 2. **Đoán từ**
```typescript
// Đoán từ
const guessResponse = await fetch('/wordle/game/user123/guess', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ word: 'CRANE' })
});

const result = await guessResponse.json();
// result.data.results chứa thông tin từng chữ cái
// result.data.nextSuggestion chứa gợi ý AI cho lượt tiếp theo
```

### 3. **Lấy gợi ý AI**
```typescript
// Lấy gợi ý từ GPT-5
const suggestionResponse = await fetch('/wordle/game/user123/suggestion');
const suggestion = await suggestionResponse.json();
console.log('AI suggests:', suggestion.data.word);
```

## Game Flow

1. **Tạo game** → AI gợi ý từ đầu tiên (mặc định: "CRANE")
2. **Đoán từ** → Nhận kết quả và gợi ý tiếp theo từ AI  
3. **Lặp lại** → Tối đa 6 lượt đoán
4. **Kết thúc** → Win/lose, game state được lưu

## Data Structures

### **WordleData**
```typescript
interface WordleData {
  absentLetters: string[];           // Chữ cái không có trong từ
  correctPositions: Record<number, string>; // Vị trí đúng
  presentLetters: Record<string, number[]>; // Chữ cái có nhưng sai vị trí
  usedWords: string[];              // Từ đã sử dụng
  currentAttempt: number;           // Lượt hiện tại
  nextWord: string;                 // Gợi ý từ AI
  isCompleted: boolean;             // Trạng thái hoàn thành
}
```

### **LetterResult**
```typescript
interface LetterResult {
  letter: string;
  position: number;
  status: 'correct' | 'present' | 'absent';
}
```

## Tối ưu hóa AI

### **Prompt Engineering**
- Phân tích game state chi tiết
- Constraint-based reasoning
- Probability-based word selection
- JSON-only response format

### **GPT-5 Configuration**
- `reasoning.effort: 'high'` - Suy luận sâu cho độ chính xác
- `text.verbosity: 'low'` - Giảm latency
- Structured prompt với rules rõ ràng

## Performance

- **Redis TTL**: 24 giờ cho game sessions
- **AI Response**: ~1-3 giây với high reasoning
- **Fallback**: Common words khi AI fail
- **Caching**: Game state persistence

## Testing

```bash
# Chạy application
npm run start:dev

# Test health check
curl http://localhost:3000/wordle/health

# Tạo game test
curl -X POST http://localhost:3000/wordle/game \
  -H "Content-Type: application/json" \
  -d '{"sessionId": "test123"}'
```

Hệ thống được thiết kế để cung cấp trải nghiệm Wordle AI tối ưu với độ chính xác cao và performance ổn định! 🚀

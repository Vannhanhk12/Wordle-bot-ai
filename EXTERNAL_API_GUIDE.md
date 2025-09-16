# External Wordle API Integration Guide

Hướng dẫn sử dụng tích hợp với External Wordle APIs từ `wordle.votee.dev`

## 🔧 Cấu hình

### Global Validation

✅ **Class-validator** được cấu hình global trong `main.ts`  
✅ **Auto-transform** và **whitelist** validation  
✅ **Strict validation** với `forbidNonWhitelisted`

### Environment Config

✅ **Global ConfigModule** để đọc `.env` files  
✅ **Type-safe** environment variables

## 📡 External API Endpoints

### 1. Daily Wordle API

**Endpoint:** `POST /wordle/external/daily`

**Request Body:**

```json
{
  "guess": "stare"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "guess": "STARE",
    "results": [
      { "slot": 0, "guess": "s", "result": "absent" },
      { "slot": 1, "guess": "t", "result": "present" },
      { "slot": 2, "guess": "a", "result": "absent" },
      { "slot": 3, "guess": "r", "result": "absent" },
      { "slot": 4, "guess": "e", "result": "correct" }
    ],
    "isComplete": false,
    "attempts": 1
  },
  "message": "Keep trying!"
}
```

### 2. Random Wordle API

**Endpoint:** `POST /wordle/external/random`

**Request Body:**

```json
{
  "guess": "stare",
  "seed": 2
}
```

**Response:** Same format as Daily API

**Note:**

- Với `seed`: từ cố định, có thể dự đoán được
- Không có `seed`: từ random, không thể dự đoán

### 3. Word Wordle API

**Endpoint:** `POST /wordle/external/word/:word`

**URL Params:** `word` - target word (5 letters)

**Request Body:**

```json
{
  "guess": "stare"
}
```

**Response:** Same format as Daily API

## 🤖 AI-Powered External API Games

### 1. AI Daily Game

**Endpoint:** `POST /wordle/external/ai/:sessionId/daily`

**Description:** AI tự động chơi Daily Wordle và đưa ra gợi ý tiếp theo

**Response:**

```json
{
  "success": true,
  "data": {
    "gameSession": {
      "id": "external:demo-session",
      "wordleData": {
        "absentLetters": ["S", "A", "R"],
        "correctPositions": {"4": "E"},
        "presentLetters": {"T": [1]},
        "usedWords": ["CRANE"],
        "currentAttempt": 2,
        "nextWord": "POINT",
        "isCompleted": false
      },
      "attempts": [...],
      "isActive": true
    },
    "currentResult": {
      "guess": "CRANE",
      "results": [...],
      "isComplete": false,
      "attempts": 1
    },
    "aiSuggestion": "POINT"
  },
  "message": "AI guessed: CRANE"
}
```

### 2. AI Random Game

**Endpoint:** `POST /wordle/external/ai/:sessionId/random`

**Request Body:**

```json
{
  "seed": 42
}
```

**Response:** Same format as AI Daily Game

### 3. AI Word Game

**Endpoint:** `POST /wordle/external/ai/:sessionId/word/:targetWord`

**URL Params:** `targetWord` - target word for AI to guess

**Response:** Same format as AI Daily Game

## 🎯 Validation Rules

### DailyGuessDto

```typescript
class DailyGuessDto {
  @IsString()
  @Length(5, 5)
  @Matches(/^[A-Za-z]+$/)
  guess: string;
}
```

### RandomGuessDto

```typescript
class RandomGuessDto {
  @IsString()
  @Length(5, 5)
  @Matches(/^[A-Za-z]+$/)
  guess: string;

  @IsOptional()
  @IsNumber()
  seed?: number;
}
```

### WordGuessDto

```typescript
class WordGuessDto {
  @IsString()
  @Length(5, 5)
  @Matches(/^[A-Za-z]+$/)
  word: string;

  @IsString()
  @Length(5, 5)
  @Matches(/^[A-Za-z]+$/)
  guess: string;
}
```

## 🚀 Usage Examples

### Curl Examples

**Daily Wordle:**

```bash
curl -X POST http://localhost:3000/wordle/external/daily \
  -H "Content-Type: application/json" \
  -d '{"guess": "stare"}'
```

**Random Wordle with seed:**

```bash
curl -X POST http://localhost:3000/wordle/external/random \
  -H "Content-Type: application/json" \
  -d '{"guess": "stare", "seed": 2}'
```

**Word Wordle:**

```bash
curl -X POST http://localhost:3000/wordle/external/word/apple \
  -H "Content-Type: application/json" \
  -d '{"guess": "stare"}'
```

**AI Daily Game:**

```bash
curl -X POST http://localhost:3000/wordle/external/ai/my-session/daily
```

### JavaScript Examples

```javascript
// Daily Wordle
const dailyResult = await fetch('/wordle/external/daily', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ guess: 'stare' }),
});

// AI Random Game with seed
const aiRandomResult = await fetch('/wordle/external/ai/session123/random', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ seed: 42 }),
});
```

## 🔄 Game Flow

### Manual Play

1. **Call API** → Nhận response với results
2. **Analyze results** → Xác định correct/present/absent letters
3. **Make next guess** → Dựa trên thông tin đã có

### AI Play

1. **Start AI session** → AI tự động guess với từ tối ưu
2. **Get results** → AI phân tích và cập nhật game state
3. **Continue** → AI đưa ra gợi ý cho lượt tiếp theo
4. **Repeat** → Cho đến khi solve hoặc hết lượt

## 🧠 AI Logic

### Conversion Logic

- **External API Response** → **Internal WordleData**
- **Absent letters** → Thêm vào `absentLetters`
- **Correct positions** → Map vào `correctPositions`
- **Present letters** → Map vào `presentLetters` với wrong positions

### GPT-5 Integration

- **High reasoning effort** cho complex analysis
- **Constraint-based** prompt engineering
- **Context-aware** suggestions based on game history
- **Fallback strategy** khi AI service unavailable

## 📊 Performance

- **External API calls** → ~200-500ms response time
- **AI predictions** → ~1-3 seconds với GPT-5
- **Redis caching** → Session persistence với TTL
- **Error handling** → Comprehensive error responses

## 🛠️ Development

### Run Demo

```bash
# Start application
npm run start:dev

# Run external API demo
node external-api-demo.js
```

### Dependencies

- `@nestjs/axios` - HTTP client
- `class-validator` - DTO validation
- `class-transformer` - Auto transformation
- `rxjs` - Reactive programming

Hệ thống đã sẵn sàng tích hợp với External Wordle APIs và cung cấp AI-powered gaming experience! 🎮🤖

# Telegram Wordle AI Bot Guide

Hướng dẫn sử dụng Telegram Bot chơi Wordle với AI GPT-5

## 🚀 Setup & Configuration

### Environment Variables

Thêm vào file `.env`:

```env
# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key_here

# Redis Configuration
REDIS_URL=redis://localhost:6379
REDIS_HOST=localhost
REDIS_PORT=6379

# Telegram Bot Configuration
TELEGRAM_BOT_TOKEN=your_bot_token_from_botfather
TELEGRAM_WEBHOOK_URL=https://yourdomain.com (for production)
TELEGRAM_WEBHOOK_PORT=3000

# Application
NODE_ENV=development
PORT=3000
```

### Tạo Telegram Bot

1. Chat với [@BotFather](https://t.me/botfather)
2. Sử dụng lệnh `/newbot`
3. Đặt tên và username cho bot
4. Copy token vào `TELEGRAM_BOT_TOKEN`

## 🎮 Game Commands

### 📅 Daily Wordle

```
/play_daily
```

- Chơi từ daily hiện tại từ wordle.votee.dev
- AI bắt đầu với từ "STARE"
- Tự động chơi đến khi giải được hoặc hết 6 lượt

### 🎲 Random Wordle

```
/play_random
/play_random 42
```

- **Không seed:** Random hoàn toàn, không thể dự đoán
- **Có seed:** Từ cố định, có thể replay với cùng seed

### 🎯 Word Wordle

```
/play_word apple
/play_word plane
```

- AI đoán từ mà user chỉ định
- Từ phải có đúng 5 chữ cái
- Chỉ chấp nhận ký tự alphabet

## 🎛️ Control Commands

### 📊 Game Status

```
/status
```

Hiển thị:

- Loại game đang chơi
- Target word (nếu là word game)
- Seed (nếu là random game)
- Attempt hiện tại (x/6)
- Kết quả lượt vừa chơi
- Absent/Present/Correct letters
- Gợi ý AI tiếp theo

### 📈 Game History

```
/history
```

- Xem tất cả attempts trong game hiện tại
- Visual representation với emoji
- Thời gian mỗi lượt

### 🛑 Stop Game

```
/stop
```

- Dừng game hiện tại
- Giải phóng session
- Có thể bắt đầu game mới

### ❓ Help

```
/help
```

- Hiển thị hướng dẫn chi tiết
- Danh sách tất cả commands

## 🎯 Game Flow

### 1. Khởi tạo Game

- User gọi command `/play_*`
- Bot tạo session mới trong Redis
- Khởi tạo WordleData với từ "STARE"

### 2. Game Loop

```
1. AI đoán từ (bắt đầu với "STARE")
2. Gọi External Wordle API
3. Nhận kết quả (correct/present/absent)
4. Cập nhật WordleData:
   - absentLetters: letters không có
   - correctPositions: {vị_trí: chữ_cái}
   - presentLetters: {chữ_cái: [vị_trí_sai]}
5. Lưu session vào Redis
6. Hiển thị kết quả realtime
7. GPT-5 phân tích và đưa ra gợi ý tiếp theo
8. Lặp lại cho đến khi:
   - Đoán đúng toàn bộ (WIN)
   - Hết 6 lượt (LOSE)
```

### 3. Data Structure

#### TelegramGameSession

```typescript
{
  userId: number;
  chatId: number;
  gameType: 'daily' | 'random' | 'word';
  targetWord?: string;
  seed?: number;
  currentAttempt: number;
  maxAttempts: 6;
  wordleData: WordleData;
  attempts: TelegramAttempt[];
  isActive: boolean;
  isCompleted: boolean;
  startTime: Date;
  endTime?: Date;
}
```

#### WordleData (for AI)

```typescript
{
  absentLetters: string[];           // ['S', 'A', 'R']
  correctPositions: Record<number, string>; // {4: 'E'}
  presentLetters: Record<string, number[]>; // {'T': [1]}
  usedWords: string[];              // ['STARE', 'POINT']
  currentAttempt: number;           // 3
  nextWord: string;                 // 'MOUND'
  isCompleted: boolean;             // false
}
```

## 🎨 UI Features

### Real-time Updates

- Hiển thị trạng thái game ngay lập tức
- Visual feedback với emoji:
  - 🟩 Correct position
  - 🟨 Present but wrong position
  - ⬜ Absent from word

### Rich Information Display

- **Game Type** với emoji phù hợp
- **Progress** (attempt x/6)
- **Target word** (cho word game)
- **Seed** (cho random game)
- **AI Analysis** với absent/present/correct letters
- **Next suggestion** từ GPT-5

### Error Handling

- Validation input commands
- External API error handling
- Session management
- User-friendly error messages

## 🧠 AI Integration

### GPT-5 Logic

- **High reasoning effort** cho analysis chính xác
- **Constraint-based prompting:**
  - Không sử dụng absent letters
  - Đặt correct letters đúng vị trí
  - Tránh present letters ở vị trí sai
  - Không lặp lại used words

### Optimization

- **Redis caching** cho sessions (TTL 24h)
- **Async processing** với setTimeout
- **Error recovery** với fallback suggestions
- **Memory efficient** data structures

## 🚀 Deployment

### Development

```bash
# Start Redis
redis-server

# Start application
npm run start:dev

# Bot sẽ polling mode
```

### Production

```bash
# Set webhook
export TELEGRAM_WEBHOOK_URL=https://yourdomain.com
export NODE_ENV=production

# Start application
npm run start:prod

# Bot sẽ webhook mode
```

## 📊 Performance

- **Response time:** ~1-3s per AI prediction
- **External API:** ~200-500ms per guess
- **Memory:** Efficient Redis storage
- **Concurrency:** Support multiple users simultaneously
- **Reliability:** Comprehensive error handling

## 🎮 Usage Examples

### Daily Game Flow

```
User: /play_daily
Bot: 🎮 Bắt đầu Daily Wordle! AI đang suy nghĩ...

Bot: 📅 Wordle AI Bot - DAILY Game
     📊 Attempt: 1/6
     🤖 AI Guess: STARE
     📋 Results: ⬜🟨⬜⬜🟩

     ❌ Absent: S, A, R
     ✅ Correct: 5:E
     🟨 Present: T:2

     🎯 Next AI Suggestion: POINT

Bot: 🤖 AI đang chuẩn bị lượt tiếp theo với từ: POINT

     [2 seconds delay]

Bot: 📅 Wordle AI Bot - DAILY Game
     📊 Attempt: 2/6
     🤖 AI Guess: POINT
     ...
```

Hệ thống Telegram Bot đã sẵn sàng cung cấp trải nghiệm Wordle AI hoàn chỉnh! 🎮🤖

const axios = require('axios');

const BASE_URL = 'http://localhost:3000';

async function demoWordleBot() {
  console.log('🎮 Wordle AI Bot Demo\n');

  try {
    // 1. Tạo game mới
    console.log('1. Tạo game mới...');
    const createResponse = await axios.post(`${BASE_URL}/wordle/game`, {
      sessionId: 'demo-session-123',
    });

    console.log('✅ Game created:', createResponse.data.message);
    console.log(
      '🤖 AI suggests:',
      createResponse.data.data.wordleData.nextWord,
    );
    console.log('');

    // 2. Lấy gợi ý AI
    console.log('2. Lấy gợi ý từ GPT-5...');
    const suggestionResponse = await axios.get(
      `${BASE_URL}/wordle/game/demo-session-123/suggestion`,
    );
    console.log('🤖 GPT-5 suggests:', suggestionResponse.data.data.word);
    console.log('');

    // 3. Đoán từ đầu tiên
    console.log('3. Đoán từ đầu tiên: CRANE');
    const guess1Response = await axios.post(
      `${BASE_URL}/wordle/game/demo-session-123/guess`,
      {
        word: 'CRANE',
      },
    );

    console.log('📊 Results:');
    guess1Response.data.data.results.forEach((result, i) => {
      const status =
        result.status === 'correct'
          ? '🟩'
          : result.status === 'present'
            ? '🟨'
            : '⬜';
      console.log(`   ${result.letter} ${status} (position ${i + 1})`);
    });

    if (guess1Response.data.data.nextSuggestion) {
      console.log(
        '🤖 Next AI suggestion:',
        guess1Response.data.data.nextSuggestion,
      );
    }
    console.log('');

    // 4. Lấy thông tin game
    console.log('4. Thông tin game hiện tại:');
    const gameResponse = await axios.get(
      `${BASE_URL}/wordle/game/demo-session-123`,
    );
    const gameData = gameResponse.data.data.wordleData;

    console.log('   Absent letters:', gameData.absentLetters.join(', '));
    console.log(
      '   Correct positions:',
      JSON.stringify(gameData.correctPositions),
    );
    console.log('   Present letters:', JSON.stringify(gameData.presentLetters));
    console.log('   Current attempt:', gameData.currentAttempt);
    console.log('');

    // 5. Lịch sử game
    console.log('5. Lịch sử đoán:');
    const historyResponse = await axios.get(
      `${BASE_URL}/wordle/game/demo-session-123/history`,
    );
    historyResponse.data.data.forEach((attempt, i) => {
      console.log(`   Attempt ${attempt.attempt}: ${attempt.word}`);
    });
    console.log('');

    // 6. Health check
    console.log('6. System health:');
    const healthResponse = await axios.get(`${BASE_URL}/wordle/health`);
    console.log('✅', healthResponse.data.message);

    const openaiHealthResponse = await axios.get(`${BASE_URL}/openai/health`);
    console.log('✅ OpenAI GPT-5:', openaiHealthResponse.data.model);
    console.log('');

    console.log('🎉 Demo completed successfully!');
    console.log('\n📋 Available endpoints:');
    console.log('   POST /wordle/game - Create new game');
    console.log('   GET  /wordle/game/:id - Get game info');
    console.log('   POST /wordle/game/:id/guess - Make a guess');
    console.log('   GET  /wordle/game/:id/suggestion - Get AI suggestion');
    console.log('   GET  /wordle/game/:id/history - Get game history');
    console.log('   POST /wordle/game/:id/reset - Reset game');
    console.log('   DELETE /wordle/game/:id - Delete game');
  } catch (error) {
    console.error('❌ Error:', error.response?.data?.message || error.message);
    console.log('\n💡 Make sure to:');
    console.log('   1. Start the application: npm run start:dev');
    console.log('   2. Set OPENAI_API_KEY in .env file');
    console.log('   3. Start Redis server: redis-server');
  }
}

// Chạy demo
demoWordleBot();

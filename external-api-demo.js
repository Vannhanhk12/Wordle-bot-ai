const axios = require('axios');

const BASE_URL = 'http://localhost:3000';

async function demoExternalWordleAPIs() {
  console.log('🎮 External Wordle APIs Demo\n');

  try {
    // 1. Test Daily Wordle API
    console.log('1. Testing Daily Wordle API...');
    const dailyResponse = await axios.post(
      `${BASE_URL}/wordle/external/daily`,
      {
        guess: 'stare',
      },
    );

    console.log('✅ Daily Wordle Response:');
    console.log('   Guess:', dailyResponse.data.data.guess);
    console.log('   Results:');
    dailyResponse.data.data.results.forEach((result) => {
      const status =
        result.result === 'correct'
          ? '🟩'
          : result.result === 'present'
            ? '🟨'
            : '⬜';
      console.log(
        `     Slot ${result.slot}: ${result.guess.toUpperCase()} ${status}`,
      );
    });
    console.log(
      '   Complete:',
      dailyResponse.data.data.isComplete ? '✅' : '❌',
    );
    console.log('');

    // 2. Test Random Wordle API with seed
    console.log('2. Testing Random Wordle API (with seed)...');
    const randomResponse = await axios.post(
      `${BASE_URL}/wordle/external/random`,
      {
        guess: 'stare',
        seed: 2,
      },
    );

    console.log('✅ Random Wordle Response (seed=2):');
    console.log('   Guess:', randomResponse.data.data.guess);
    console.log('   Results:');
    randomResponse.data.data.results.forEach((result) => {
      const status =
        result.result === 'correct'
          ? '🟩'
          : result.result === 'present'
            ? '🟨'
            : '⬜';
      console.log(
        `     Slot ${result.slot}: ${result.guess.toUpperCase()} ${status}`,
      );
    });
    console.log(
      '   Complete:',
      randomResponse.data.data.isComplete ? '✅' : '❌',
    );
    console.log('');

    // 3. Test Word Wordle API
    console.log('3. Testing Word Wordle API (target: "apple")...');
    const wordResponse = await axios.post(
      `${BASE_URL}/wordle/external/word/apple`,
      {
        guess: 'stare',
      },
    );

    console.log('✅ Word Wordle Response:');
    console.log('   Target: APPLE');
    console.log('   Guess:', wordResponse.data.data.guess);
    console.log('   Results:');
    wordResponse.data.data.results.forEach((result) => {
      const status =
        result.result === 'correct'
          ? '🟩'
          : result.result === 'present'
            ? '🟨'
            : '⬜';
      console.log(
        `     Slot ${result.slot}: ${result.guess.toUpperCase()} ${status}`,
      );
    });
    console.log(
      '   Complete:',
      wordResponse.data.data.isComplete ? '✅' : '❌',
    );
    console.log('');

    // 4. Test AI Daily Game
    console.log('4. Testing AI Daily Game...');
    const aiDailyResponse = await axios.post(
      `${BASE_URL}/wordle/external/ai/demo-ai-daily/daily`,
    );

    console.log('✅ AI Daily Game Response:');
    console.log('   AI Guess:', aiDailyResponse.data.data.currentResult.guess);
    console.log('   Results:');
    aiDailyResponse.data.data.currentResult.results.forEach((result) => {
      const status =
        result.result === 'correct'
          ? '🟩'
          : result.result === 'present'
            ? '🟨'
            : '⬜';
      console.log(
        `     Slot ${result.slot}: ${result.guess.toUpperCase()} ${status}`,
      );
    });
    console.log(
      '   Complete:',
      aiDailyResponse.data.data.currentResult.isComplete ? '✅' : '❌',
    );
    if (aiDailyResponse.data.data.aiSuggestion) {
      console.log(
        '   Next AI Suggestion:',
        aiDailyResponse.data.data.aiSuggestion,
      );
    }
    console.log('');

    // 5. Test AI Random Game with seed
    console.log('5. Testing AI Random Game (seed=42)...');
    const aiRandomResponse = await axios.post(
      `${BASE_URL}/wordle/external/ai/demo-ai-random/random`,
      { seed: 42 },
    );

    console.log('✅ AI Random Game Response:');
    console.log('   AI Guess:', aiRandomResponse.data.data.currentResult.guess);
    console.log('   Results:');
    aiRandomResponse.data.data.currentResult.results.forEach((result) => {
      const status =
        result.result === 'correct'
          ? '🟩'
          : result.result === 'present'
            ? '🟨'
            : '⬜';
      console.log(
        `     Slot ${result.slot}: ${result.guess.toUpperCase()} ${status}`,
      );
    });
    console.log(
      '   Complete:',
      aiRandomResponse.data.data.currentResult.isComplete ? '✅' : '❌',
    );
    if (aiRandomResponse.data.data.aiSuggestion) {
      console.log(
        '   Next AI Suggestion:',
        aiRandomResponse.data.data.aiSuggestion,
      );
    }
    console.log('');

    // 6. Test AI Word Game
    console.log('6. Testing AI Word Game (target: "plane")...');
    const aiWordResponse = await axios.post(
      `${BASE_URL}/wordle/external/ai/demo-ai-word/word/plane`,
    );

    console.log('✅ AI Word Game Response:');
    console.log('   Target: PLANE');
    console.log('   AI Guess:', aiWordResponse.data.data.currentResult.guess);
    console.log('   Results:');
    aiWordResponse.data.data.currentResult.results.forEach((result) => {
      const status =
        result.result === 'correct'
          ? '🟩'
          : result.result === 'present'
            ? '🟨'
            : '⬜';
      console.log(
        `     Slot ${result.slot}: ${result.guess.toUpperCase()} ${status}`,
      );
    });
    console.log(
      '   Complete:',
      aiWordResponse.data.data.currentResult.isComplete ? '✅' : '❌',
    );
    if (aiWordResponse.data.data.aiSuggestion) {
      console.log(
        '   Next AI Suggestion:',
        aiWordResponse.data.data.aiSuggestion,
      );
    }
    console.log('');

    console.log('🎉 External APIs Demo completed successfully!');
    console.log('\n📋 Available External API Endpoints:');
    console.log('   POST /wordle/external/daily - Play daily Wordle');
    console.log(
      '   POST /wordle/external/random - Play random Wordle (with optional seed)',
    );
    console.log(
      '   POST /wordle/external/word/:word - Play with specific target word',
    );
    console.log(
      '   POST /wordle/external/ai/:sessionId/daily - AI plays daily Wordle',
    );
    console.log(
      '   POST /wordle/external/ai/:sessionId/random - AI plays random Wordle',
    );
    console.log(
      '   POST /wordle/external/ai/:sessionId/word/:word - AI plays specific word',
    );
  } catch (error) {
    console.error('❌ Error:', error.response?.data?.message || error.message);
    console.log('\n💡 Make sure to:');
    console.log('   1. Start the application: npm run start:dev');
    console.log('   2. Set OPENAI_API_KEY in .env file');
    console.log('   3. Start Redis server: redis-server');
    console.log(
      '   4. External API https://wordle.votee.dev:8000 is accessible',
    );
  }
}

// Chạy demo
demoExternalWordleAPIs();

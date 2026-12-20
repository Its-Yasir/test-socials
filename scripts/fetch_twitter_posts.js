/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs');
const path = require('path');
const { twitterReadConfig } = require('../src/lib/twitterReadConfig.js');

/**
 * Helper to get Twitter API key from process env or .env file
 */
function getApiKey() {
  if (process.env.TWITTER_API_KEY && process.env.TWITTER_API_KEY.trim() !== '') {
    return process.env.TWITTER_API_KEY.trim();
  }

  const envPath = path.resolve(__dirname, '..', '.env');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    const match = envContent.match(/TWITTER_API_KEY=(.*)/);
    if (match && match[1] && match[1].trim() !== '') {
      return match[1].trim();
    }
  }

  throw new Error('TWITTER_API_KEY not found in process environment or .env file');
}

/**
 * Execute search query or get user posts and save output to JSON
 */
async function runTwitterApiTask() {
  const mode = process.argv[2] || 'search'; // 'search' or 'user'
  const queryOrUser = process.argv[3] || 'buildinpublic OR AI OR webdev';
  const outputFile = process.argv[4] || 'twitter_posts_output.json';

  console.log('----------------------------------------------------');
  console.log(`🚀 Starting Twitter fetcher task...`);
  console.log(`📌 Mode: ${mode}`);
  console.log(`🔎 Query / Target: "${queryOrUser}"`);
  console.log(`📄 Target JSON Output File: ${outputFile}`);
  console.log('----------------------------------------------------');

  try {
    const { base, apiKey } = twitterReadConfig(getApiKey);

    let url = '';
    if (mode === 'user') {
      url = `${base}/twitter/user/last_tweets?userName=${encodeURIComponent(queryOrUser)}`;
    } else {
      url = `${base}/twitter/tweet/advanced_search?query=${encodeURIComponent(queryOrUser)}&queryType=Latest`;
    }

    console.log(`🌐 Fetching from API URL: ${url}`);
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'error',
      headers: {
        'X-API-Key': apiKey,
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(response.status === 410
        ? 'X endpoint retired (410). Check X_READ_ORIGIN and X_READ_KEY.'
        : `HTTP Error ${response.status}`);
    }

    const data = await response.json();
    const outputPath = path.resolve(__dirname, '..', outputFile);

    // Save exact output to JSON file
    fs.writeFileSync(outputPath, JSON.stringify(data, null, 2), 'utf-8');

    console.log(`\n✅ Output saved successfully!`);
    console.log(`📁 File Location: ${outputPath}`);
    const tweets = data.tweets ?? data.data?.tweets;
    if (Array.isArray(tweets)) {
      console.log(`📊 Total Tweets Fetched: ${tweets.length}`);
    }
    if (data.has_next_page !== undefined) {
      console.log(`🔄 Has Next Page: ${data.has_next_page}`);
    }
    console.log('----------------------------------------------------\n');
  } catch (error) {
    console.error(`❌ Execution Failed:`, error.message);
    process.exit(1);
  }
}

runTwitterApiTask();

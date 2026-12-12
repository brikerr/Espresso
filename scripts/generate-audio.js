#!/usr/bin/env node
// Generate narration audio files via ElevenLabs TTS API.
// Usage: ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID=... node scripts/generate-audio.js

var https = require('https');
var fs = require('fs');
var path = require('path');

var API_KEY = process.env.ELEVENLABS_API_KEY;
var VOICE_ID = process.env.ELEVENLABS_VOICE_ID;

if (!API_KEY || !VOICE_ID) {
  console.error('Error: Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID environment variables.');
  process.exit(1);
}

var OUTPUT_DIR = path.join(__dirname, '..', 'audio');
if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

var chapters = require('./narration');

function generateChapter(index) {
  if (index >= chapters.length) {
    console.log('\nAll chapters generated successfully.');
    return;
  }

  var chapter = chapters[index];
  var outFile = path.join(OUTPUT_DIR, chapter.id + '.mp3');
  console.log('Generating ' + chapter.id + '...');

  var postData = JSON.stringify({
    text: chapter.text,
    model_id: 'eleven_multilingual_v2',
    voice_settings: {
      stability: 0.5,
      similarity_boost: 0.75,
      style: 0.3,
      use_speaker_boost: true
    }
  });

  var options = {
    hostname: 'api.elevenlabs.io',
    port: 443,
    path: '/v1/text-to-speech/' + VOICE_ID,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'xi-api-key': API_KEY,
      'Accept': 'audio/mpeg'
    }
  };

  var req = https.request(options, function(res) {
    if (res.statusCode !== 200) {
      var body = '';
      res.on('data', function(d) { body += d; });
      res.on('end', function() {
        console.error('  Error ' + res.statusCode + ' for ' + chapter.id + ': ' + body);
        generateChapter(index + 1);
      });
      return;
    }

    var file = fs.createWriteStream(outFile);
    res.pipe(file);
    file.on('finish', function() {
      file.close();
      var size = fs.statSync(outFile).size;
      console.log('  Saved ' + outFile + ' (' + Math.round(size / 1024) + ' KB)');
      setTimeout(function() { generateChapter(index + 1); }, 1000);
    });
  });

  req.on('error', function(e) {
    console.error('  Request error for ' + chapter.id + ': ' + e.message);
    generateChapter(index + 1);
  });

  req.write(postData);
  req.end();
}

console.log('ElevenLabs TTS Audio Generator — Espresso Extraction Anatomy');
console.log('Voice ID: ' + VOICE_ID);
console.log('Output: ' + OUTPUT_DIR);
console.log('---');
generateChapter(0);

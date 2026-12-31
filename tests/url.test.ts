import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateVideoURL, validateQuality} from '../src/lib/server/url.ts';
test('normalizes individual YouTube links',()=>{
 assert.deepEqual(validateVideoURL('https://youtu.be/AbCdEf12345?t=2'),{url:'https://www.youtube.com/watch?v=AbCdEf12345',platform:'YouTube'});
 assert.equal(validateVideoURL('https://www.youtube.com/shorts/AbCdEf12345').url,'https://www.youtube.com/watch?v=AbCdEf12345');
});
test('normalizes Instagram links',()=>assert.deepEqual(validateVideoURL('https://www.instagram.com/reel/AbCd123/?igsh=abc'),{url:'https://www.instagram.com/reel/AbCd123/',platform:'Instagram'}));
test('rejects arbitrary hosts, credentials, playlists, profiles, non-HTTPS',()=>{
 for(const value of ['http://youtube.com/watch?v=AbCdEf12345','https://youtube.com.evil.test/watch?v=AbCdEf12345','https://evil.test','https://www.youtube.com/playlist?list=PL123','https://instagram.com/someuser/','https://x@youtUbe.com/watch?v=AbCdEf12345','https://youtube.com:444/watch?v=AbCdEf12345','file:///etc/passwd','-o test']) assert.throws(()=>validateVideoURL(value),value);
});
test('quality allowlist',()=>{assert.equal(validateQuality('1080'),'1080');assert.throws(()=>validateQuality('--exec'));});

/* Copyright 2024 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License
 */

/**
 * @fileoverview
 * Slack notifications via Slack App (Bot User OAuth Token).
 * Requires SLACK_BOT_TOKEN (from Secret Manager) and SLACK_CHANNEL (env).
 * No-op if either is unset.
 */

const {logger} = require('./logger');

const SLACK_BOT_TOKEN_ENV = 'SLACK_BOT_TOKEN';
const SLACK_CHANNEL_ENV = 'SLACK_CHANNEL';
const SLACK_API_URL = 'https://slack.com/api/chat.postMessage';

/**
 * Send a message to Slack using the Slack Web API (chat.postMessage).
 * Uses SLACK_BOT_TOKEN (Bot User OAuth Token) and SLACK_CHANNEL from env.
 * No-op if either is unset. Fire-and-forget; does not throw.
 *
 * @param {{ text: string } | string} message - Slack message. If string, used as text. If object, must have text.
 */
function notifySlack(message) {
  const token = process.env[SLACK_BOT_TOKEN_ENV];
  const channel = process.env[SLACK_CHANNEL_ENV];
  if (
    !token ||
    typeof token !== 'string' ||
    token.trim() === '' ||
    !channel ||
    typeof channel !== 'string' ||
    channel.trim() === ''
  ) {
    logger.debug({
      message: 'Slack notification skipped: SLACK_BOT_TOKEN or SLACK_CHANNEL not set',
      hasToken: !!(token && typeof token === 'string' && token.trim() !== ''),
      hasChannel: !!(channel && typeof channel === 'string' && channel.trim() !== ''),
    });
    return;
  }
  const text =
    typeof message === 'string'
      ? message
      : message && typeof message.text === 'string'
        ? message.text
        : String(message);
  const channelTrimmed = channel.trim();
  logger.info({
    message: 'Sending Slack notification',
    channel: channelTrimmed,
    textPreview: text.length > 80 ? `${text.slice(0, 80)}...` : text,
  });
  const body = {channel: channelTrimmed, text};
  fetch(SLACK_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      Authorization: `Bearer ${token.trim()}`,
    },
    body: JSON.stringify(body),
  })
    .then((res) => {
      if (!res.ok) {
        return res.text().then((t) => {
          throw new Error(`Slack API ${res.status}: ${t}`);
        });
      }
      return res.json();
    })
    .then((data) => {
      if (data.ok) {
        logger.info({
          message: 'Slack notification sent',
          channel: channelTrimmed,
          ts: data.ts,
        });
      } else {
        logger.warn({
          message: 'Slack API returned not ok',
          channel: channelTrimmed,
          error: data.error,
        });
      }
    })
    .catch((err) => {
      logger.warn({
        message: 'Slack notification failed',
        channel: channelTrimmed,
        err,
      });
    });
}

module.exports = {
  notifySlack,
};

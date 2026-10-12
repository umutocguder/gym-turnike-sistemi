/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { createServer } from '../src/server.js';

const appServer = createServer();

export default function handler(req, res) {
  appServer.emit('request', req, res);
}

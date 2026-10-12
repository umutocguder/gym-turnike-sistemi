/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { handleApiRequest } from '../src/server.js';

export default async function handler(req, res) {
  return handleApiRequest(req, res);
}

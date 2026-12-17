"use client";

import { createAuthClient } from "better-auth/react";

// No baseURL: the client uses the page's own origin, so one build works on any host.
export const authClient = createAuthClient();

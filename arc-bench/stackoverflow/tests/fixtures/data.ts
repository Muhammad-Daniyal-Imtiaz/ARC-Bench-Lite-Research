export const password = "Password123!";
export const body = "I am building a Node.js service and need a safe retry pattern for idempotent HTTP requests. I have already tried a simple timeout wrapper, but I need guidance on exponential backoff, duplicate suppression, timeout handling, and observability across intermittent failures in production. What patterns should I use and how should I structure retries so the client remains correct, debuggable, and safe for repeated delivery attempts?";
export const answerBody = "Use exponential backoff together with an idempotency key so duplicate requests can be safely retried without creating duplicate side effects in downstream services.";
export const retryTitle = "How can I safely retry an idempotent HTTP request in Node.js?";
export const accountRoles = ["stack_user","helpful_user","question_creator","question_editor","answer_submitter","answer_voter","answer_accept_owner","answer_edit_user","answer_validation_user"] as const;
export function identityFor(role: string, token: string) {
  if (!/^[a-z_]+$/.test(role) || !/^[a-f0-9]+$/.test(token)) throw new Error('Invalid identity material');
  return {email:role+'+'+token+'@example.com',password:'Valid9!'+token,displayName:role+'+'+token+'@example.com'};
}
// Read-only catalog and editorial records; accounts and posts come from UI use.
export const initialEnvironment = {
  tags:['python','javascript','node.js','http','retry'],
  widgets:['The Overflow Blog','Featured on Meta','Hot Network Questions'],
} as const;

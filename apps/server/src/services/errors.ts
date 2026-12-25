/** Lỗi có câu chữ để hiện thẳng cho người dùng. */
export class UserError extends Error {
  status: 400 | 401 | 404 | 409 | 429;
  constructor(message: string, status: 400 | 401 | 404 | 409 | 429 = 400) { super(message); this.status = status; }
}

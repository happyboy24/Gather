export interface User {
  id: string;
  email: string;
  displayName: string;
  createdAt: number;
}

export interface CreateUserInput {
  id: string;
  email: string;
  displayName: string;
  createdAt: number;
}

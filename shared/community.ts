import type { Role } from './types.js';

export interface ProductComment {
  id: number;
  productId: number;
  parentId?: number | null;
  deleted?: boolean;
  userId: number;
  author: string;
  authorRole: Role;
  body: string;
  likes: number;
  dislikes: number;
  myReaction: 'like' | 'dislike' | null;
  createdAt: string;
  updatedAt: string;
}

export interface CommentPage {
  items: ProductComment[];
  replies?: ProductComment[];
  total: number;
  page: number;
  pages: number;
}

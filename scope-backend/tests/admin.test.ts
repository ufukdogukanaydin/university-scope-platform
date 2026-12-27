import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import request from 'supertest';
import app from '../src/server';
import { prisma } from '../src/prisma/client';
import jwt from 'jsonwebtoken';

jest.mock('../src/prisma/client', () => ({
  prisma: {
    category: {
      update: jest.fn(),
    },
  },
}));

const TEST_JWT_SECRET = process.env.JWT_SECRET || 'fallback_super_secret_key';
const CATEGORY_ID = '123e4567-e89b-12d3-a456-426614174000';

const tokenFor = (role: string) => jwt.sign({ userId: 'user-1', role }, TEST_JWT_SECRET);

const updateCategory = (role: string, body: object) =>
  request(app)
    .put(`/api/admin/categories/${CATEGORY_ID}`)
    .set('Authorization', `Bearer ${tokenFor(role)}`)
    .send(body);

describe('PUT /api/admin/categories/:categoryId', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('Should let an admin rename a category (200)', async () => {
    (prisma.category.update as any).mockResolvedValue({ id: CATEGORY_ID, name: 'Robotics' });

    const response = await updateCategory('ADMIN', { name: 'Robotics' });

    expect(response.status).toBe(200);
    expect(response.body.category.name).toBe('Robotics');
    expect(prisma.category.update).toHaveBeenCalledWith({
      where: { id: CATEGORY_ID },
      data: { name: 'Robotics' },
    });
  });

  it('Should return 400 when the name is missing', async () => {
    const response = await updateCategory('ADMIN', {});

    expect(response.status).toBe(400);
    expect(prisma.category.update).not.toHaveBeenCalled();
  });

  it('Should return 403 for a student', async () => {
    const response = await updateCategory('STUDENT', { name: 'Robotics' });

    expect(response.status).toBe(403);
    expect(prisma.category.update).not.toHaveBeenCalled();
  });
});

describe('Request validation', () => {
  it('Should answer invalid input with 400 and the failing fields', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: '' });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Validation failed');
    expect(response.body.errors.map((e: { field: string }) => e.field)).toEqual(['body.email', 'body.password']);
  });
});

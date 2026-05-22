/**
 * POST /api/todos - Create a new todo
 * GET /api/todos - List todos for current user (with filters/search/sort)
 * 
 * File: app/api/todos/route.ts
 */

import { NextRequest, NextResponse } from 'next/server';
import { todoDB, validation, CreateTodoInput } from '@/lib/db';
import { getSession } from '@/lib/auth';

/**
 * POST /api/todos
 * Create a new todo for the current user
 * 
 * Request body:
 * {
 *   title: string (required, 1-255 chars)
 *   priority?: 'high' | 'medium' | 'low'
 *   dueDate?: 'YYYY-MM-DD'
 *   dueTime?: 'HH:MM'
 *   reminder?: '15m' | '30m' | '1h' | '2h' | '1d' | '2d' | '1w'
 *   recurrence?: 'daily' | 'weekly' | 'monthly' | 'yearly'
 *   recurrenceEndDate?: 'YYYY-MM-DD'
 *   description?: string
 * }
 * 
 * Response: 201 Created
 * {
 *   id: string
 *   userId: string
 *   title: string
 *   completed: boolean
 *   priority: string
 *   dueDate: string | null
 *   dueTime: string | null
 *   reminder: string | null
 *   recurrence: string | null
 *   recurrenceEndDate: string | null
 *   createdAt: string
 *   updatedAt: string
 *   subtasks: []
 *   tags: []
 * }
 * 
 * Error responses:
 * - 400 Bad Request: Validation failed
 * - 401 Unauthorized: Not authenticated
 * - 500 Internal Server Error: Database error
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    const body = await request.json();

    // Validate input
    const errors = validation.validateTodoInput(body);
    if (errors) {
      return NextResponse.json(
        { errors },
        { status: 400 }
      );
    }

    // Create todo
    const todo = todoDB.create(session.userId, body as CreateTodoInput);

    return NextResponse.json(todo, { status: 201 });
  } catch (error) {
    console.error('Error creating todo:', error);
    return NextResponse.json(
      { error: 'Failed to create todo' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/todos
 * Fetch all todos for current user with optional filtering
 * 
 * Query parameters:
 * - completed?: boolean (filter by completion status)
 * - priority?: string (filter by priority: high, medium, low)
 * - tag?: string (filter by tag ID)
 * - search?: string (search in title, case-insensitive)
 * - dueBefore?: 'YYYY-MM-DD' (todos due before this date)
 * - dueAfter?: 'YYYY-MM-DD' (todos due after this date)
 * - sortBy?: 'dueDate' | 'priority' | 'created' | 'updated'
 * - sortOrder?: 'asc' | 'desc'
 * 
 * Response: 200 OK
 * {
 *   todos: Todo[],
 *   total: number
 * }
 * 
 * Error responses:
 * - 401 Unauthorized: Not authenticated
 * - 500 Internal Server Error: Database error
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    const searchParams = request.nextUrl.searchParams;

    // Get all todos for user
    let todos = todoDB.getByUserId(session.userId);

    // Apply filters
    const completed = searchParams.get('completed');
    if (completed !== null) {
      const completedBool = completed === 'true';
      todos = todos.filter(t => t.completed === completedBool);
    }

    const priority = searchParams.get('priority');
    if (priority) {
      todos = todos.filter(t => t.priority === priority);
    }

    const search = searchParams.get('search');
    if (search) {
      const searchLower = search.toLowerCase();
      todos = todos.filter(t =>
        t.title.toLowerCase().includes(searchLower)
      );
    }

    const tag = searchParams.get('tag');
    if (tag) {
      todos = todos.filter(t =>
        t.tags?.some(tg => tg.id === tag)
      );
    }

    const dueAfter = searchParams.get('dueAfter');
    if (dueAfter) {
      todos = todos.filter(t =>
        t.dueDate && t.dueDate >= dueAfter
      );
    }

    const dueBefore = searchParams.get('dueBefore');
    if (dueBefore) {
      todos = todos.filter(t =>
        t.dueDate && t.dueDate <= dueBefore
      );
    }

    // Apply sorting
    const sortBy = searchParams.get('sortBy') || 'created';
    const sortOrder = searchParams.get('sortOrder') || 'desc';
    const isAsc = sortOrder === 'asc';

    todos.sort((a, b) => {
      let aVal: any;
      let bVal: any;

      if (sortBy === 'dueDate') {
        aVal = a.dueDate || '';
        bVal = b.dueDate || '';
      } else if (sortBy === 'priority') {
        const priorityOrder = { high: 3, medium: 2, low: 1 };
        aVal = priorityOrder[a.priority as keyof typeof priorityOrder] || 0;
        bVal = priorityOrder[b.priority as keyof typeof priorityOrder] || 0;
      } else if (sortBy === 'updated') {
        aVal = a.updatedAt;
        bVal = b.updatedAt;
      } else {
        // Default: created
        aVal = a.createdAt;
        bVal = b.createdAt;
      }

      if (aVal < bVal) return isAsc ? -1 : 1;
      if (aVal > bVal) return isAsc ? 1 : -1;
      return 0;
    });

    return NextResponse.json({
      todos,
      total: todos.length,
    });
  } catch (error) {
    console.error('Error fetching todos:', error);
    return NextResponse.json(
      { error: 'Failed to fetch todos' },
      { status: 500 }
    );
  }
}

import { NextResponse, type NextRequest } from 'next/server';
import { searchCards } from '@/lib/lorcast';

// GET /api/cartas?q=elsa 207  → lista de cartas com preço
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q') ?? '';
  if (q.trim().length < 2) return NextResponse.json([]);
  try {
    const cards = await searchCards(q);
    return NextResponse.json(cards);
  } catch {
    return NextResponse.json({ error: 'Falha ao consultar a Lorcast' }, { status: 502 });
  }
}

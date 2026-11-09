export type Category = {
  id: number;
  name: string;
  order: number;
};

export type Movie = {
  id: number;
  category_id: number;
  title: string;
  url: string | null;
  priority: number;
  created_by: string | null;
  votes_count: number;
  has_voted: boolean;
  created_at: string;
};

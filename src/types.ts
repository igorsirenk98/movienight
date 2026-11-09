export type Category = {
  id: number;
  name: string;
  order: number;
};

export type Reaction = {
  id: number;
  comment_id: number;
  user_id: string;
  emoji: string;
};

export type Comment = {
  id: number;
  movie_id: number;
  user_id: string;
  user_name: string | null;
  content: string;
  created_at: string;
  reactions: Reaction[];
};

export type Movie = {
  id: number;
  category_id: number;
  title: string;
  url: string | null;
  genre: string | null;
  order: number;
  created_by: string | null;
  created_by_name: string | null;
  votes_count: number;
  has_voted: boolean;
  comments: Comment[];
  created_at: string;
  poster_url: string | null;
};

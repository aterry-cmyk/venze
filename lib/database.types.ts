// Generated from the live Supabase schema (public). Regenerate after a migration.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Rel = { foreignKeyName: string; columns: string[]; isOneToOne: boolean; referencedRelation: string; referencedColumns: string[] };

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" };
  public: {
    Tables: {
      blocks: {
        Row: { blocked: string; blocker: string; created_at: string };
        Insert: { blocked: string; blocker: string; created_at?: string };
        Update: { blocked?: string; blocker?: string; created_at?: string };
        Relationships: [
          { foreignKeyName: "blocks_blocked_fkey"; columns: ["blocked"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "blocks_blocker_fkey"; columns: ["blocker"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      comments: {
        Row: { body: string; created_at: string; id: string; post_id: string; user_id: string; mod_sig: string | null };
        Insert: { body: string; created_at?: string; id?: string; post_id: string; user_id: string; mod_sig?: string | null };
        Update: { body?: string; created_at?: string; id?: string; post_id?: string; user_id?: string };
        Relationships: [
          { foreignKeyName: "comments_post_id_fkey"; columns: ["post_id"]; isOneToOne: false; referencedRelation: "posts"; referencedColumns: ["id"] },
          { foreignKeyName: "comments_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      courts: {
        Row: { country: string; state: string | null; district: string | null; kind: string; price_hour: number | null; contact: string | null; address: string | null; sizes: string[]; verified: boolean; verified_at: string | null; place_id: string | null; source: string; added_by: string | null; created_at: string; id: string; lat: number; lit: boolean; lng: number; name: string; surface: string; zone_id: string | null; demo: boolean };
        Insert: { country?: string; state?: string | null; district?: string | null; kind?: string; price_hour?: number | null; contact?: string | null; address?: string | null; sizes?: string[]; verified?: boolean; verified_at?: string | null; place_id?: string | null; source?: string; added_by?: string | null; created_at?: string; id?: string; lat: number; lit?: boolean; lng: number; name: string; surface?: string; zone_id?: string | null };
        Update: { country?: string; state?: string | null; district?: string | null; kind?: string; price_hour?: number | null; contact?: string | null; address?: string | null; sizes?: string[]; verified?: boolean; verified_at?: string | null; place_id?: string | null; source?: string; added_by?: string | null; created_at?: string; id?: string; lat?: number; lit?: boolean; lng?: number; name?: string; surface?: string; zone_id?: string | null };
        Relationships: [
          { foreignKeyName: "courts_added_by_fkey"; columns: ["added_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "courts_zone_id_fkey"; columns: ["zone_id"]; isOneToOne: false; referencedRelation: "zones"; referencedColumns: ["id"] },
        ];
      };
      crew_invites: {
        Row: { code: string; created_at: string; crew_id: string };
        Insert: { code: string; created_at?: string; crew_id: string };
        Update: { code?: string; created_at?: string; crew_id?: string };
        Relationships: [];
      };
      promo_rewards: {
        Row: { user_id: string; game_id: string | null; invites: number; claimed_at: string; paid_at: string | null; paid_by: string | null; note: string | null };
        Insert: { user_id: string; game_id?: string | null; invites: number; claimed_at?: string; paid_at?: string | null; paid_by?: string | null; note?: string | null };
        Update: { user_id?: string; game_id?: string | null; invites?: number; claimed_at?: string; paid_at?: string | null; paid_by?: string | null; note?: string | null };
        Relationships: [{ foreignKeyName: "promo_rewards_user_id_fkey"; columns: ["user_id"]; isOneToOne: true; referencedRelation: "profiles"; referencedColumns: ["id"] }];
      };
      scouting_requests: {
        Row: { user_id: string; created_at: string; handled_at: string | null; handled_by: string | null };
        Insert: { user_id: string; created_at?: string; handled_at?: string | null; handled_by?: string | null };
        Update: { user_id?: string; created_at?: string; handled_at?: string | null; handled_by?: string | null };
        Relationships: [{ foreignKeyName: "scouting_requests_user_id_fkey"; columns: ["user_id"]; isOneToOne: true; referencedRelation: "profiles"; referencedColumns: ["id"] }];
      };
      game_private: {
        Row: { game_id: string; pay_to: string | null };
        Insert: { game_id: string; pay_to?: string | null };
        Update: { game_id?: string; pay_to?: string | null };
        Relationships: [];
      };
      game_votes: {
        Row: { created_at: string; game_id: string; mvp: string | null; result: string; user_id: string };
        Insert: { created_at?: string; game_id: string; mvp?: string | null; result: string; user_id: string };
        Update: Partial<Database["public"]["Tables"]["game_votes"]["Insert"]>;
        Relationships: [];
      };
      crew_members: {
        Row: { crew_id: string; joined_at: string; role: string; user_id: string; chat_read_id: number };
        Insert: { crew_id: string; joined_at?: string; role?: string; user_id: string };
        Update: { crew_id?: string; joined_at?: string; role?: string; user_id?: string };
        Relationships: [
          { foreignKeyName: "crew_members_crew_id_fkey"; columns: ["crew_id"]; isOneToOne: false; referencedRelation: "crews"; referencedColumns: ["id"] },
          { foreignKeyName: "crew_members_user_id_fkey"; columns: ["user_id"]; isOneToOne: true; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      crew_requests: {
        Row: { created_at: string; crew_id: string; user_id: string };
        Insert: { created_at?: string; crew_id: string; user_id: string };
        Update: { created_at?: string; crew_id?: string; user_id?: string };
        Relationships: [
          { foreignKeyName: "crew_requests_crew_id_fkey"; columns: ["crew_id"]; isOneToOne: false; referencedRelation: "crews"; referencedColumns: ["id"] },
          { foreignKeyName: "crew_requests_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      crews: {
        Row: { country: string; state: string | null; area: string | null; created_at: string; created_by: string; event_id: string | null; id: string; name: string; open: boolean; tag: string; youth: boolean; demo: boolean };
        Insert: { country?: string; state?: string | null; area?: string | null; created_at?: string; created_by: string; event_id?: string | null; id?: string; name: string; open?: boolean; tag: string; youth?: boolean };
        Update: { area?: string | null; created_at?: string; created_by?: string; event_id?: string | null; id?: string; name?: string; open?: boolean; tag?: string; youth?: boolean };
        Relationships: [
          { foreignKeyName: "crews_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      disputes: {
        Row: { created_at: string; game_id: string; id: string; raised_by: string; reason: string; resolved_at: string | null };
        Insert: { created_at?: string; game_id: string; id?: string; raised_by: string; reason: string; resolved_at?: string | null };
        Update: { created_at?: string; game_id?: string; id?: string; raised_by?: string; reason?: string; resolved_at?: string | null };
        Relationships: [
          { foreignKeyName: "disputes_game_id_fkey"; columns: ["game_id"]; isOneToOne: false; referencedRelation: "games"; referencedColumns: ["id"] },
          { foreignKeyName: "disputes_raised_by_fkey"; columns: ["raised_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      follows: {
        Row: { created_at: string; followee: string; follower: string };
        Insert: { created_at?: string; followee: string; follower: string };
        Update: { created_at?: string; followee?: string; follower?: string };
        Relationships: [
          { foreignKeyName: "follows_followee_fkey"; columns: ["followee"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "follows_follower_fkey"; columns: ["follower"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      game_players: {
        Row: { paid: boolean; captain: boolean; check_in_distance_m: number | null; checked_in_at: string | null; game_id: string; joined_at: string; side: string; user_id: string };
        Insert: { paid?: boolean; captain?: boolean; check_in_distance_m?: number | null; checked_in_at?: string | null; game_id: string; joined_at?: string; side: string; user_id: string };
        Update: { paid?: boolean; captain?: boolean; check_in_distance_m?: number | null; checked_in_at?: string | null; game_id?: string; joined_at?: string; side?: string; user_id?: string };
        Relationships: [
          { foreignKeyName: "game_players_game_id_fkey"; columns: ["game_id"]; isOneToOne: false; referencedRelation: "games"; referencedColumns: ["id"] },
          { foreignKeyName: "game_players_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      draft_picks: {
        Row: { auto: boolean; crew_id: string; made_at: string; pick_no: number; round: number; tournament_id: string; user_id: string };
        Insert: { auto?: boolean; crew_id: string; made_at?: string; pick_no: number; round: number; tournament_id: string; user_id: string };
        Update: Partial<Database["public"]["Tables"]["draft_picks"]["Insert"]>;
        Relationships: [];
      };
      draft_pool: {
        Row: { entered_at: string; pitch: string | null; position: string | null; tournament_id: string; user_id: string; waiver_accepted_at: string; waiver_version: string };
        Insert: { entered_at?: string; pitch?: string | null; position?: string | null; tournament_id: string; user_id: string; waiver_accepted_at: string; waiver_version: string };
        Update: Partial<Database["public"]["Tables"]["draft_pool"]["Insert"]>;
        Relationships: [];
      };
      games: {
        Row: {
          away_crew: string | null; away_score: number | null; court_id: string; created_at: string; created_by: string | null; duration_min: number;
          first_report_at: string | null; home_crew: string | null; home_score: number | null; id: string; level_max: number; level_min: number;
          mode: string; notes: string | null; ranked: boolean; round: number | null; settled_at: string | null; slot: number | null;
          starts_at: string; status: string; tiebreak: string | null; tournament_id: string | null; stage: string | null; group_name: string | null;
          cost_total: number | null; winner: string | null; teams_at: string | null; vote_asked_at: string | null; carrier: string | null;
          private: boolean; country: string; demo: boolean;
        };
        Insert: {
          away_crew?: string | null; away_score?: number | null; court_id: string; created_at?: string; created_by: string; duration_min?: number;
          first_report_at?: string | null; home_crew?: string | null; home_score?: number | null; id?: string; level_max?: number; level_min?: number;
          mode: string; notes?: string | null; ranked?: boolean; round?: number | null; settled_at?: string | null; slot?: number | null;
          starts_at: string; status?: string; tiebreak?: string | null; tournament_id?: string | null; stage?: string | null; group_name?: string | null;
          cost_total?: number | null; winner?: string | null; teams_at?: string | null; vote_asked_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["games"]["Insert"]>;
        Relationships: [
          { foreignKeyName: "games_away_crew_fkey"; columns: ["away_crew"]; isOneToOne: false; referencedRelation: "crews"; referencedColumns: ["id"] },
          { foreignKeyName: "games_court_id_fkey"; columns: ["court_id"]; isOneToOne: false; referencedRelation: "courts"; referencedColumns: ["id"] },
          { foreignKeyName: "games_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "games_home_crew_fkey"; columns: ["home_crew"]; isOneToOne: false; referencedRelation: "crews"; referencedColumns: ["id"] },
          { foreignKeyName: "games_tournament_id_fkey"; columns: ["tournament_id"]; isOneToOne: false; referencedRelation: "tournaments"; referencedColumns: ["id"] },
        ];
      };
      goal_reviews: {
        Row: { approve: boolean; created_at: string; note: string | null; reviewer: string; submission_id: string };
        Insert: { approve: boolean; created_at?: string; note?: string | null; reviewer: string; submission_id: string };
        Update: { approve?: boolean; created_at?: string; note?: string | null; reviewer?: string; submission_id?: string };
        Relationships: [
          { foreignKeyName: "goal_reviews_reviewer_fkey"; columns: ["reviewer"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "goal_reviews_submission_id_fkey"; columns: ["submission_id"]; isOneToOne: false; referencedRelation: "goal_submissions"; referencedColumns: ["id"] },
        ];
      };
      goal_submissions: {
        Row: { created_at: string; decided_at: string | null; goal_id: string; id: string; status: string; user_id: string; video_path: string };
        Insert: { created_at?: string; decided_at?: string | null; goal_id: string; id?: string; status?: string; user_id: string; video_path: string };
        Update: { created_at?: string; decided_at?: string | null; goal_id?: string; id?: string; status?: string; user_id?: string; video_path?: string };
        Relationships: [
          { foreignKeyName: "goal_submissions_goal_id_fkey"; columns: ["goal_id"]; isOneToOne: false; referencedRelation: "goals"; referencedColumns: ["id"] },
          { foreignKeyName: "goal_submissions_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      goals: {
        Row: { active: boolean; details: string; id: string; level_up: boolean; points: number; sort: number; tier_min: number; title: string };
        Insert: { active?: boolean; details: string; id: string; level_up?: boolean; points?: number; sort?: number; tier_min?: number; title: string };
        Update: { active?: boolean; details?: string; id?: string; level_up?: boolean; points?: number; sort?: number; tier_min?: number; title?: string };
        Relationships: [];
      };
      likes: {
        Row: { created_at: string; post_id: string; user_id: string };
        Insert: { created_at?: string; post_id: string; user_id: string };
        Update: { created_at?: string; post_id?: string; user_id?: string };
        Relationships: [
          { foreignKeyName: "likes_post_id_fkey"; columns: ["post_id"]; isOneToOne: false; referencedRelation: "posts"; referencedColumns: ["id"] },
          { foreignKeyName: "likes_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      messages: {
        Row: { body: string; created_at: string; crew_id: string | null; game_id: string | null; id: number; user_id: string; mod_sig: string | null };
        Insert: { body: string; created_at?: string; crew_id?: string | null; game_id?: string | null; id?: never; user_id: string; mod_sig?: string | null };
        Update: { body?: string; created_at?: string; crew_id?: string | null; game_id?: string | null; id?: never; user_id?: string };
        Relationships: [
          { foreignKeyName: "messages_crew_id_fkey"; columns: ["crew_id"]; isOneToOne: false; referencedRelation: "crews"; referencedColumns: ["id"] },
          { foreignKeyName: "messages_game_id_fkey"; columns: ["game_id"]; isOneToOne: false; referencedRelation: "games"; referencedColumns: ["id"] },
          { foreignKeyName: "messages_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      notifications: {
        Row: { body: string | null; created_at: string; id: number; kind: string; link: string | null; read_at: string | null; title: string; user_id: string };
        Insert: { body?: string | null; created_at?: string; id?: never; kind: string; link?: string | null; read_at?: string | null; title: string; user_id: string };
        Update: { body?: string | null; created_at?: string; id?: never; kind?: string; link?: string | null; read_at?: string | null; title?: string; user_id?: string };
        Relationships: [
          { foreignKeyName: "notifications_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      participation_bank: {
        Row: { created_at: string; game_id: string; redeemed_at: string | null; user_id: string };
        Insert: { created_at?: string; game_id: string; redeemed_at?: string | null; user_id: string };
        Update: { created_at?: string; game_id?: string; redeemed_at?: string | null; user_id?: string };
        Relationships: [
          { foreignKeyName: "participation_bank_game_id_fkey"; columns: ["game_id"]; isOneToOne: false; referencedRelation: "games"; referencedColumns: ["id"] },
          { foreignKeyName: "participation_bank_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      platinum_invites: {
        Row: { accepted_at: string | null; created_at: string; invited_by: string | null; user_id: string };
        Insert: { accepted_at?: string | null; created_at?: string; invited_by?: string | null; user_id: string };
        Update: { accepted_at?: string | null; created_at?: string; invited_by?: string | null; user_id?: string };
        Relationships: [
          { foreignKeyName: "platinum_invites_user_id_fkey"; columns: ["user_id"]; isOneToOne: true; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      moderation_log: {
        Row: { id: number; user_id: string | null; kind: string; action: "blocked" | "held"; category: string; excerpt: string; note: string | null; created_at: string };
        Insert: { id?: never; user_id?: string | null; kind: string; action: "blocked" | "held"; category: string; excerpt?: string; note?: string | null; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["moderation_log"]["Insert"]>;
        Relationships: [
          { foreignKeyName: "moderation_log_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      staff_audit: {
        Row: { id: number; actor: string | null; action: string; target: string | null; detail: string | null; created_at: string };
        Insert: { id?: never; actor?: string | null; action: string; target?: string | null; detail?: string | null; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["staff_audit"]["Insert"]>;
        Relationships: [];
      };
      seasons: {
        Row: { id: number; name: string; starts_on: string; ends_on: string; closed_at: string | null };
        Insert: { id: number; name: string; starts_on: string; ends_on: string; closed_at?: string | null };
        Update: Partial<Database["public"]["Tables"]["seasons"]["Insert"]>;
        Relationships: [];
      };
      season_points: {
        Row: { season_id: number; user_id: string; points: number };
        Insert: { season_id: number; user_id: string; points?: number };
        Update: Partial<Database["public"]["Tables"]["season_points"]["Insert"]>;
        Relationships: [
          { foreignKeyName: "season_points_season_id_fkey"; columns: ["season_id"]; isOneToOne: false; referencedRelation: "seasons"; referencedColumns: ["id"] },
          { foreignKeyName: "season_points_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      trophies: {
        Row: { id: string; user_id: string; kind: "cup" | "medal" | "achievement"; code: string; title: string; detail: string | null; season_id: number | null; tournament_id: string | null; earned_at: string };
        Insert: { id?: string; user_id: string; kind: "cup" | "medal" | "achievement"; code: string; title: string; detail?: string | null; season_id?: number | null; tournament_id?: string | null; earned_at?: string };
        Update: Partial<Database["public"]["Tables"]["trophies"]["Insert"]>;
        Relationships: [
          { foreignKeyName: "trophies_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      player_stats: {
        Row: {
          draws: number; fair_play: number; games: number; goals_done: number; level: number; losses: number; platinum: boolean;
          points: number; updated_at: string; user_id: string; verified: boolean; wins: number; mvps: number; no_shows: number;
          suspended_until: string | null; suspensions: number;
        };
        Insert: {
          draws?: number; fair_play?: number; games?: number; goals_done?: number; level?: number; losses?: number; platinum?: boolean;
          points?: number; updated_at?: string; user_id: string; verified?: boolean; wins?: number; mvps?: number; no_shows?: number;
        };
        Update: Partial<Database["public"]["Tables"]["player_stats"]["Insert"]>;
        Relationships: [
          { foreignKeyName: "player_stats_user_id_fkey"; columns: ["user_id"]; isOneToOne: true; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      points_ledger: {
        Row: { amount: number; created_at: string; game_id: string | null; id: number; kind: string; note: string | null; submission_id: string | null; user_id: string };
        Insert: { amount: number; created_at?: string; game_id?: string | null; id?: never; kind: string; note?: string | null; submission_id?: string | null; user_id: string };
        Update: { amount?: number; created_at?: string; game_id?: string | null; id?: never; kind?: string; note?: string | null; submission_id?: string | null; user_id?: string };
        Relationships: [
          { foreignKeyName: "points_ledger_game_id_fkey"; columns: ["game_id"]; isOneToOne: false; referencedRelation: "games"; referencedColumns: ["id"] },
          { foreignKeyName: "points_ledger_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      posts: {
        Row: {
          caption: string | null; court_id: string | null; created_at: string; crew_only: boolean; game_id: string | null; hidden: boolean;
          id: string; media_kind: string | null; media_path: string | null; user_id: string;
          is_goal: boolean; embed_kind: string | null; embed_id: string | null; embed_author: string | null;
          views: number; mod_sig: string | null; demo: boolean;
        };
        Insert: {
          caption?: string | null; court_id?: string | null; created_at?: string; crew_only?: boolean; game_id?: string | null; hidden?: boolean;
          id?: string; media_kind?: string | null; media_path?: string | null; user_id: string;
          is_goal?: boolean; embed_kind?: string | null; embed_id?: string | null; embed_author?: string | null; mod_sig?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["posts"]["Insert"]>;
        Relationships: [
          { foreignKeyName: "posts_court_id_fkey"; columns: ["court_id"]; isOneToOne: false; referencedRelation: "courts"; referencedColumns: ["id"] },
          { foreignKeyName: "posts_game_id_fkey"; columns: ["game_id"]; isOneToOne: false; referencedRelation: "games"; referencedColumns: ["id"] },
          { foreignKeyName: "posts_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      profiles: {
        Row: {
          area: string | null; avatar_cfg: Json | null; avatar_path: string | null; bio: string | null; created_at: string; display_name: string; foot: string | null;
          handle: string; id: string; is_minor: boolean; position: string | null; fav_club: string | null; fav_national: string | null;
          category: string | null; school_team: string | null; fav_players: string[]; play_areas: string[]; invited_by: string | null; onboarded_at: string | null;
          country: string; state: string | null; demo: boolean;
        };
        Insert: {
          area?: string | null; avatar_cfg?: Json | null; avatar_path?: string | null; bio?: string | null; created_at?: string; display_name: string; foot?: string | null;
          handle: string; id: string; is_minor?: boolean; position?: string | null; fav_club?: string | null; fav_national?: string | null;
          country?: string; state?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      profiles_private: {
        Row: { birth_date: string; id: string };
        Insert: { birth_date: string; id: string };
        Update: { birth_date?: string; id?: string };
        Relationships: [
          { foreignKeyName: "profiles_private_id_fkey"; columns: ["id"]; isOneToOne: true; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      reports: {
        Row: { created_at: string; handled_at: string | null; id: string; message_id: number | null; post_id: string | null; reason: string; reporter: string | null; user_id: string | null; source: "player" | "ai" };
        Insert: { created_at?: string; handled_at?: string | null; id?: string; message_id?: number | null; post_id?: string | null; reason: string; reporter?: string | null; user_id?: string | null; source?: "player" | "ai" };
        Update: { created_at?: string; handled_at?: string | null; id?: string; message_id?: number | null; post_id?: string | null; reason?: string; reporter?: string | null; user_id?: string | null; source?: "player" | "ai" };
        Relationships: [
          { foreignKeyName: "reports_message_id_fkey"; columns: ["message_id"]; isOneToOne: false; referencedRelation: "messages"; referencedColumns: ["id"] },
          { foreignKeyName: "reports_post_id_fkey"; columns: ["post_id"]; isOneToOne: false; referencedRelation: "posts"; referencedColumns: ["id"] },
          { foreignKeyName: "reports_reporter_fkey"; columns: ["reporter"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "reports_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      score_reports: {
        Row: { away_score: number; created_at: string; game_id: string; home_score: number; reporter: string; role: string; tiebreak: string | null };
        Insert: { away_score: number; created_at?: string; game_id: string; home_score: number; reporter: string; role: string; tiebreak?: string | null };
        Update: { away_score?: number; created_at?: string; game_id?: string; home_score?: number; reporter?: string; role?: string; tiebreak?: string | null };
        Relationships: [
          { foreignKeyName: "score_reports_game_id_fkey"; columns: ["game_id"]; isOneToOne: false; referencedRelation: "games"; referencedColumns: ["id"] },
          { foreignKeyName: "score_reports_reporter_fkey"; columns: ["reporter"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      staff: {
        Row: { user_id: string };
        Insert: { user_id: string };
        Update: { user_id?: string };
        Relationships: [];
      };
      teams: {
        Row: { active: boolean; color1: string | null; color2: string | null; country: string; fetched_at: string | null; id: string; kind: string; league: string | null; name: string; sort: number; youtube_channels: string[]; instagram: string | null; ig_fetched_at: string | null };
        Insert: { active?: boolean; color1?: string | null; color2?: string | null; country: string; fetched_at?: string | null; id: string; kind: string; league?: string | null; name: string; sort?: number; youtube_channels?: string[]; instagram?: string | null; ig_fetched_at?: string | null };
        Update: Partial<Database["public"]["Tables"]["teams"]["Insert"]>;
        Relationships: [];
      };
      team_videos: {
        Row: { added_at: string; channel_title: string | null; published_at: string; short: boolean; source: string; team_id: string; title: string; video_id: string };
        Insert: { added_at?: string; channel_title?: string | null; published_at: string; short?: boolean; source?: string; team_id: string; title: string; video_id: string };
        Update: Partial<Database["public"]["Tables"]["team_videos"]["Insert"]>;
        Relationships: [
          { foreignKeyName: "team_videos_team_id_fkey"; columns: ["team_id"]; isOneToOne: false; referencedRelation: "teams"; referencedColumns: ["id"] },
        ];
      };
      tournament_entries: {
        Row: { created_at: string; crew_id: string; seed: number | null; tournament_id: string; group_name: string | null };
        Insert: { created_at?: string; crew_id: string; seed?: number | null; tournament_id: string; group_name?: string | null };
        Update: { created_at?: string; crew_id?: string; seed?: number | null; tournament_id?: string; group_name?: string | null };
        Relationships: [
          { foreignKeyName: "tournament_entries_crew_id_fkey"; columns: ["crew_id"]; isOneToOne: false; referencedRelation: "crews"; referencedColumns: ["id"] },
          { foreignKeyName: "tournament_entries_tournament_id_fkey"; columns: ["tournament_id"]; isOneToOne: false; referencedRelation: "tournaments"; referencedColumns: ["id"] },
        ];
      };
      tournament_roster: {
        Row: { added_at: string; captain: boolean; checked_in_at: string | null; crew_id: string; tournament_id: string; user_id: string; waiver_accepted_at: string | null; waiver_version: string | null };
        Insert: { added_at?: string; captain?: boolean; checked_in_at?: string | null; crew_id: string; tournament_id: string; user_id: string; waiver_accepted_at?: string | null; waiver_version?: string | null };
        Update: Partial<Database["public"]["Tables"]["tournament_roster"]["Insert"]>;
        Relationships: [
          { foreignKeyName: "tournament_roster_crew_id_fkey"; columns: ["crew_id"]; isOneToOne: false; referencedRelation: "crews"; referencedColumns: ["id"] },
          { foreignKeyName: "tournament_roster_tournament_id_fkey"; columns: ["tournament_id"]; isOneToOne: false; referencedRelation: "tournaments"; referencedColumns: ["id"] },
          { foreignKeyName: "tournament_roster_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      tournaments: {
        Row: {
          court_id: string | null; created_at: string; created_by: string; format: string; id: string; mode: string; name: string;
          size: number; starts_on: string; status: string; winner_crew: string | null;
          slug: string | null; structure: string; official: boolean; prize: string | null; description: string | null; venue_note: string | null;
          kickoff_at: string | null; registration_closes_at: string | null; min_age: number; roster_min: number; roster_max: number;
          invite_only: boolean; prize_paid_at: string | null; waiver_version: string;
          entry: string; draft_at: string | null; draft_rounds: number; pick_seconds: number; draft_state: string; pick_no: number; pick_deadline: string | null;
          demo: boolean;
        };
        Insert: {
          court_id?: string | null; created_at?: string; created_by: string; format?: string; id?: string; mode: string; name: string;
          size: number; starts_on: string; status?: string; winner_crew?: string | null;
          slug?: string | null; structure?: string; official?: boolean; prize?: string | null; description?: string | null; venue_note?: string | null;
          kickoff_at?: string | null; registration_closes_at?: string | null; min_age?: number; roster_min?: number; roster_max?: number;
          invite_only?: boolean; prize_paid_at?: string | null; waiver_version?: string;
          entry?: string; draft_at?: string | null; draft_rounds?: number; pick_seconds?: number; draft_state?: string; pick_no?: number; pick_deadline?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["tournaments"]["Insert"]>;
        Relationships: [
          { foreignKeyName: "tournaments_court_id_fkey"; columns: ["court_id"]; isOneToOne: false; referencedRelation: "courts"; referencedColumns: ["id"] },
          { foreignKeyName: "tournaments_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "tournaments_winner_crew_fkey"; columns: ["winner_crew"]; isOneToOne: false; referencedRelation: "crews"; referencedColumns: ["id"] },
        ];
      };
      push_subscriptions: {
        Row: { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; lang: string; created_at: string };
        Insert: { id?: string; user_id: string; endpoint: string; p256dh: string; auth: string; lang?: string; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["push_subscriptions"]["Insert"]>;
        Relationships: [];
      };
      ios_devices: {
        Row: { id: string; user_id: string; token: string; env: string; lang: string; created_at: string };
        Insert: { id?: string; user_id: string; token: string; env?: string; lang?: string; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["ios_devices"]["Insert"]>;
        Relationships: [];
      };
      zones: {
        Row: { created_at: string; id: string; lat: number; lng: number; name: string; radius_m: number };
        Insert: { created_at?: string; id?: string; lat: number; lng: number; name: string; radius_m?: number };
        Update: { created_at?: string; id?: string; lat?: number; lng?: number; name?: string; radius_m?: number };
        Relationships: [];
      };
    };
    Views: {
      zone_control: {
        Row: { crew_id: string | null; share: number | null; wins: number | null; zone_id: string | null };
        Relationships: [
          { foreignKeyName: "courts_zone_id_fkey"; columns: ["zone_id"]; isOneToOne: false; referencedRelation: "zones"; referencedColumns: ["id"] },
        ];
      };
    };
    Functions: {
      set_player_details: { Args: { p_category: string | null; p_school_team: string | null; p_fav_players: string[]; p_play_areas: string[]; p_invited_by: string | null }; Returns: undefined };
      my_invites: { Args: Record<PropertyKey, never>; Returns: number };
      my_first_duel: { Args: Record<PropertyKey, never>; Returns: string | null };
      claim_first_game_reward: { Args: Record<PropertyKey, never>; Returns: undefined };
      staff_mark_reward_paid: { Args: { p_user: string; p_note: string }; Returns: undefined };
      request_scouting: { Args: Record<PropertyKey, never>; Returns: undefined };
      staff_handle_scouting: { Args: { p_user: string }; Returns: undefined };
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: undefined };
      phone_verified: { Args: { p_user: string }; Returns: boolean };
      set_fav_teams: { Args: { p_club: string | null; p_national: string | null }; Returns: undefined };
      staff_save_team: {
        Args: { p_active: boolean; p_channels: string[]; p_color1: string; p_color2: string; p_country: string; p_id: string; p_kind: string; p_league: string; p_name: string };
        Returns: undefined;
      };
      claim_team_refresh: { Args: { p_key: string; p_team: string }; Returns: string[] | null };
      ingest_team_videos: { Args: { p_key: string; p_team: string; p_videos: Json }; Returns: number };
      claim_team_reels: { Args: { p_key: string; p_team: string }; Returns: string | null };
      ingest_team_reels: { Args: { p_key: string; p_team: string; p_reels: Json }; Returns: number };
      staff_set_team_instagram: { Args: { p_id: string; p_username: string }; Returns: undefined };
      crew_for_invite: { Args: { p_code: string }; Returns: Json };
      crew_invite: { Args: Record<PropertyKey, never>; Returns: string };
      join_crew_by_code: { Args: { p_code: string }; Returns: string };
      make_teams: { Args: { p_game: string }; Returns: undefined };
      set_paid: { Args: { p_game: string; p_paid: boolean; p_user: string }; Returns: undefined };
      set_pay_to: { Args: { p_game: string; p_pay_to: string }; Returns: undefined };
      set_game_carrier: { Args: { p_game: string; p_user?: string | null }; Returns: undefined };
      game_boss: { Args: { p_game: string }; Returns: string };
      vote_result: { Args: { p_game: string; p_mvp?: string; p_result: string }; Returns: string };
      staff_save_court: {
        Args: {
          p_address: string; p_contact: string; p_district: string; p_id: string | null; p_kind: string; p_lat: number; p_lit: boolean; p_lng: number;
          p_name: string; p_place_id: string | null; p_price: number | null; p_sizes: string[]; p_surface: string; p_verified: boolean; p_country?: string; p_state?: string;
        };
        Returns: string;
      };
      draft_board: { Args: { p_slug: string }; Returns: Json };
      draft_pick: { Args: { p_t: string; p_user: string }; Returns: undefined };
      draft_tick: { Args: { p_t: string }; Returns: undefined };
      enter_draft: { Args: { p_pitch: string; p_position: string; p_t: string; p_waiver: boolean }; Returns: undefined };
      leave_draft: { Args: { p_t: string }; Returns: undefined };
      staff_add_draft_team: { Args: { p_captain: string; p_name: string; p_t: string; p_tag: string }; Returns: string };
      staff_create_draft_event: {
        Args: {
          p_court: string; p_description: string; p_draft_at: string; p_format: string; p_kickoff: string; p_min_age?: number; p_name: string;
          p_pick_seconds?: number; p_prize: string; p_rounds?: number; p_slug: string; p_venue_note: string;
        };
        Returns: string;
      };
      staff_remove_draft_team: { Args: { p_crew: string; p_t: string }; Returns: undefined };
      start_draft: { Args: { p_t: string }; Returns: undefined };
      accept_waiver: { Args: { p_t: string }; Returns: undefined };
      event_check_in: { Args: { p_code: string; p_slug: string }; Returns: string };
      event_code: { Args: { p_t: string }; Returns: string };
      event_standings: {
        Args: { p_t: string };
        Returns: { crew_id: string; drawn: number; ga: number; gd: number; gf: number; group_name: string; lost: number; name: string; played: number; pts: number; tag: string; won: number }[];
      };
      public_event: { Args: { p_slug: string }; Returns: Json };
      register_crew: { Args: { p_t: string; p_users: string[] }; Returns: undefined };
      staff_create_event: {
        Args: {
          p_closes?: string; p_court: string; p_description: string; p_format: string; p_invite_only?: boolean; p_kickoff: string; p_min_age?: number;
          p_name: string; p_prize: string; p_size?: number; p_slug: string; p_structure?: string; p_venue_note: string;
        };
        Returns: string;
      };
      staff_mark_prize_paid: { Args: { p_t: string }; Returns: undefined };
      staff_register_crew: { Args: { p_crew: string; p_t: string; p_users: string[] }; Returns: undefined };
      start_event: { Args: { p_t: string }; Returns: undefined };
      withdraw_crew: { Args: { p_t: string }; Returns: undefined };
      accept_platinum: { Args: Record<PropertyKey, never>; Returns: undefined };
      add_court: {
        Args: { p_lat: number; p_lit: boolean; p_lng: number; p_name: string; p_surface: string; p_district?: string; p_kind?: string; p_price?: number; p_contact?: string; p_address?: string; p_sizes?: string[]; p_country?: string; p_state?: string };
        Returns: string;
      };
      answer_crew_request: { Args: { p_accept: boolean; p_crew: string; p_user: string }; Returns: undefined };
      cancel_game: { Args: { p_game: string }; Returns: undefined };
      check_in: { Args: { p_game: string; p_lat: number; p_lng: number }; Returns: number };
      complete_onboarding: {
        Args: { p_area: string; p_birth_date: string; p_display_name: string; p_foot: string; p_handle: string; p_position: string; p_country?: string; p_state?: string };
        Returns: undefined;
      };
      create_crew: { Args: { p_area: string; p_name: string; p_open: boolean; p_tag: string; p_country?: string; p_state?: string }; Returns: string };
      create_game: {
        Args: {
          p_away_crew?: string; p_court: string; p_duration: number; p_home_crew?: string; p_level_max: number; p_level_min: number;
          p_mode: string; p_notes?: string; p_ranked: boolean; p_starts_at: string; p_cost?: number; p_pay_to?: string; p_private?: boolean;
        };
        Returns: string;
      };
      create_tournament: {
        Args: { p_court: string; p_format: string; p_mode: string; p_name: string; p_size: number; p_starts_on: string };
        Returns: string;
      };
      dispute_game: { Args: { p_game: string; p_reason: string }; Returns: undefined };
      enter_tournament: { Args: { p_t: string }; Returns: undefined };
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean };
      join_crew_side: { Args: { p_game: string }; Returns: undefined };
      join_game: { Args: { p_game: string; p_side: string }; Returns: undefined };
      leave_crew: { Args: Record<PropertyKey, never>; Returns: undefined };
      leave_game: { Args: { p_game: string }; Returns: undefined };
      view_post: { Args: { p_post: string }; Returns: undefined };
      current_season: { Args: Record<string, never>; Returns: number };
      team_chat_unread: { Args: Record<string, never>; Returns: number };
      save_push_subscription: { Args: { p_endpoint: string; p_p256dh: string; p_auth: string; p_lang?: string }; Returns: undefined };
      remove_push_subscription: { Args: { p_endpoint: string }; Returns: undefined };
      push_gone: { Args: { p_key: string; p_endpoints: string[] }; Returns: number };
      save_ios_device: { Args: { p_token: string; p_env?: string; p_lang?: string }; Returns: undefined };
      remove_ios_device: { Args: { p_token: string }; Returns: undefined };
      ios_gone: { Args: { p_key: string; p_tokens: string[] }; Returns: number };
      staff_set_app_key: { Args: { p_name: string; p_value: string }; Returns: undefined };
      staff_app_keys: { Args: Record<string, never>; Returns: string[] };
      app_keys: { Args: { p_key: string }; Returns: Json };
      mark_team_chat_read: { Args: Record<string, never>; Returns: undefined };
      log_moderation: { Args: { p_kind: string; p_action: string; p_category: string; p_excerpt: string; p_note: string; p_sig: string }; Returns: undefined };
      hold_post_for_review: { Args: { p_post: string; p_reason: string; p_sig: string }; Returns: undefined };
      staff_close_report: { Args: { p_report: string; p_show: boolean }; Returns: undefined };
      mod_enforced: { Args: Record<string, never>; Returns: boolean };
      my_crew: { Args: Record<PropertyKey, never>; Returns: string };
      my_level: { Args: Record<PropertyKey, never>; Returns: number };
      nearby_courts: {
        Args: { p_km?: number; p_lat: number; p_lng: number };
        Returns: { distance_m: number; id: string; lat: number; lit: boolean; lng: number; name: string; surface: string; upcoming: number; zone_id: string }[];
      };
      redeem_participation: { Args: Record<PropertyKey, never>; Returns: number };
      report_score: { Args: { p_away: number; p_game: string; p_home: number; p_tiebreak?: string }; Returns: string };
      request_crew: { Args: { p_crew: string }; Returns: string };
      resolve_dispute: { Args: { a: number; h: number; p_game: string; tb?: string }; Returns: undefined };
      review_goal: { Args: { p_approve: boolean; p_note?: string; p_sub: string }; Returns: string };
      set_crew_role: { Args: { p_role: string; p_user: string }; Returns: undefined };
      staff_hide_post: { Args: { h: boolean; p: string }; Returns: undefined };
      staff_invite_platinum: { Args: { u: string }; Returns: undefined };
      staff_set_verified: { Args: { u: string; v: boolean }; Returns: undefined };
      staff_overview: { Args: Record<string, never>; Returns: Json };
      staff_suspend: { Args: { p_user: string; p_days: number; p_reason: string }; Returns: undefined };
      staff_lift_suspension: { Args: { p_user: string }; Returns: undefined };
      staff_members: { Args: Record<string, never>; Returns: { user_id: string; handle: string | null; display_name: string | null }[] };
      staff_add: { Args: { p_handle: string }; Returns: undefined };
      staff_remove: { Args: { p_user: string }; Returns: undefined };
      staff_broadcast: { Args: { p_title: string; p_body?: string | null; p_country?: string | null; p_link?: string | null }; Returns: number };
      staff_note_export: { Args: { p_rows: number; p_filter: string }; Returns: undefined };
      start_tournament: { Args: { p_first_kickoff: string; p_t: string }; Returns: undefined };
      submit_goal: { Args: { p_goal: string; p_video_path: string }; Returns: string };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Row<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
export type _Rel = Rel;

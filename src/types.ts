export interface DateRange {
  start: string;
  end: string;
}

export interface RevenueAnalysis {
  net_revenue: number;
  gross_revenue: number;
  refunds: number;
  transaction_count: number;
  prior_week_revenue: number;
  delta_pct: number;
  z_score: number | null;
  flags: string[];
  notes: string;
}

export interface BookingAnalysis {
  scheduled: number;
  attended: number;
  no_shows: number;
  attendance_rate: number;
  prior_attended: number;
  delta_pct: number;
  z_score: number | null;
  flags: string[];
  notes: string;
}

export interface ReachAnalysis {
  total_reach: number;
  total_impressions: number;
  profile_views: number;
  new_followers: number;
  prior_reach: number;
  delta_pct: number;
  z_score: number | null;
  flags: string[];
  notes: string;
}

export interface InquiryAnalysis {
  total_count: number;
  breakdown: {
    cold_inbound: number;
    warm_referral: number;
    brand_partner: number;
  };
  junk_count: number;
  prior_count: number;
  delta_pct: number;
  top_senders: { from: string; subject_preview: string }[];
  flags: string[];
  notes: string;
}

export interface ClientAnalysis {
  clients: {
    name: string;
    adherence_pct: number;
    weight_lb: number | null;
    body_fat_pct: number | null;
    message_count: number;
    days_since_contact: number;
    trend: "up" | "flat" | "down";
    flag: string | null;
  }[];
  flags: string[];
  notes: string;
}

export interface PartnerAnalysis {
  partners: {
    name: string;
    posts_count: number;
    reach: number;
    bookings: number;
    revenue: number;
    conv_rate: number;
  }[];
  top_partner: string;
  flags: string[];
  notes: string;
}

export interface ForecastAnalysis {
  revenue_4wk_projection: number;
  bookings_4wk_projection: number;
  reach_4wk_projection: number;
  revenue_trend_slope: number;
  quarter_to_date_revenue: number;
  projected_quarter_total: number;
  vs_target_pct: number;
  flags: string[];
  notes: string;
}

export interface DigestRecord {
  week: string;
  range_start: string;
  range_end: string;
  revenue_net: number;
  revenue_gross: number;
  refunds: number;
  transaction_count: number;
  bookings_scheduled: number;
  bookings_attended: number;
  bookings_no_shows: number;
  reach_total: number;
  impressions_total: number;
  profile_views: number;
  new_followers: number;
  inquiries_count: number;
  digest_path: string;
  flags: string[];
  raw?: unknown;
}

export interface CliOptions {
  week: "current" | "last" | string;
  dryRun: boolean;
  critique: boolean;
  content: boolean;
  forecast: boolean;
  skipSupabase: boolean;
  skipSlack: boolean;
}

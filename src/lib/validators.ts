import { z } from "zod";
import { parseDateValue } from "@/lib/dates";

const optionalText = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((value) => value || undefined);

const optionalDate = z
  .string()
  .optional()
  .transform((value) => (value && value.length > 0 ? parseDateValue(value) : undefined))
  .refine((value) => value === undefined || !Number.isNaN(value.getTime()), {
    message: "Invalid date"
  });

const requiredDate = z
  .string()
  .min(1, "Date is required")
  .transform((value) => parseDateValue(value))
  .refine((value) => !Number.isNaN(value.getTime()), "Invalid date");

const amount = z.coerce
  .number()
  .finite()
  .positive("Amount must be greater than zero")
  .max(1_000_000_000);

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters").max(128),
    confirmPassword: z.string()
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"]
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Password is required")
});

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  description: optionalText,
  category: optionalText,
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  dueDate: optionalDate,
  recurrence: z.enum(["none", "daily", "weekly", "monthly"]).default("none")
});

export const eventSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(160),
    description: optionalText,
    location: optionalText,
    start: optionalDate,
    end: optionalDate,
    allDay: z.coerce.boolean().default(false),
    color: z.enum(["blue", "navy", "green", "amber", "rose"]).default("blue")
  })
  .refine((data) => data.start || data.end, {
    message: "Start date/time is required",
    path: ["start"]
  })
  .refine((data) => !data.end || !data.start || data.end >= data.start, {
    message: "End time must be after start time",
    path: ["end"]
  });

export const reminderSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  notes: optionalText,
  remindAt: requiredDate,
  repeat: z.enum(["none", "daily", "weekly", "monthly", "yearly"]).default("none"),
  type: z.enum(["meeting", "doctor", "document", "bill", "event", "other"]).default("other"),
  remindBefore: z.enum(["on-the-day", "1-day", "3-days", "1-week"]).default("on-the-day"),
  emailReminder: z.coerce.boolean().default(false),
  snoozedUntil: optionalDate
});

export const noteSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  content: z.string().trim().min(1, "Note is required").max(20000),
  pinned: z.coerce.boolean().default(false),
  noteDate: optionalText,
  noteTime: optionalText,
  type: z.enum(["general", "event", "meeting", "idea", "important"]).default("general")
});

export const expenseSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  amount,
  category: z.string().trim().min(1).max(80).default("Other"),
  date: requiredDate,
  notes: optionalText,
  accountId: z
    .string()
    .optional()
    .transform((value) => value || undefined)
});

export const incomeSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  amount,
  category: z.string().trim().min(1).max(80).default("Salary"),
  date: requiredDate,
  notes: optionalText,
  accountId: z
    .string()
    .optional()
    .transform((value) => value || undefined)
});

export const accountSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  type: z.enum(["bank", "cash", "credit", "investment", "other"]).default("bank"),
  balance: z.coerce.number().finite().min(-1_000_000_000).max(1_000_000_000),
  currency: z.string().trim().min(3).max(3).default("INR")
});

export const budgetSchema = z.object({
  category: z.string().trim().min(1, "Category is required").max(80),
  amount,
  month: z.string().regex(/^\d{4}-\d{2}$/, "Month is required")
});

export const savingsGoalSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  targetAmount: amount,
  currentAmount: z.coerce.number().finite().min(0).max(1_000_000_000).default(0),
  targetDate: optionalDate
});

export const investmentSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  type: z
    .enum([
      "Mutual Fund",
      "Stocks",
      "Fixed Deposit",
      "Gold",
      "Real Estate",
      "PPF",
      "Other"
    ])
    .default("Mutual Fund"),
  investedAmount: amount,
  currentValue: z.coerce.number().finite().min(0).max(1_000_000_000),
  units: z.coerce.number().finite().min(0).optional(),
  purchaseDate: optionalDate,
  notes: optionalText
});

export const watchlistSchema = z.object({
  symbol: z.string().trim().min(1, "Symbol is required").max(20).toUpperCase(),
  name: z.string().trim().min(1, "Name is required").max(120),
  targetPrice: z.coerce.number().finite().min(0).optional(),
  notes: optionalText
});

export const documentMetaSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  category: z.enum([
    "Identity",
    "Insurance",
    "Bills",
    "Bank",
    "Certificates",
    "Medical",
    "Tax",
    "Other"
  ]).default("Other"),
  expiryDate: optionalDate,
  tags: optionalText
});

export const growSkillSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  category: z.string().trim().min(1, "Category is required").max(60),
  description: optionalText,
  dailyMinutes: z.coerce.number().int().min(5).max(480).default(20)
});

export const growActivitySchema = z.object({
  skillId: z.string().min(1, "Skill is required"),
  title: z.string().trim().min(1, "Activity is required").max(160),
  notes: optionalText,
  minutes: z.coerce.number().int().min(1).max(1440),
  date: requiredDate
});

export const activitySchema = z.object({
  name: z.string().trim().min(1, "Activity name is required").max(160),
  category: z.string().trim().min(1).max(60).default("Custom"),
  duration: z.coerce.number().int().min(1).max(1440).optional(),
  startedAt: optionalDate,
  endedAt: optionalDate,
  notes: optionalText,
});

export const familySpaceSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80)
});

export const familyJoinSchema = z.object({
  inviteCode: z.string().trim().min(6, "Enter a valid invite code").max(20)
});

export const familyShareSchema = z.object({
  resourceType: z.enum(["document", "event", "info"]),
  resourceId: z.string().optional(),
  title: z.string().trim().min(1).max(160),
  content: optionalText
});

export const assistantSchema = z.object({
  query: z.string().trim().min(1, "Ask a question").max(2000)
});

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  currency: z.string().trim().min(3).max(3).toUpperCase()
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(8, "Password must be at least 8 characters").max(128),
    confirmPassword: z.string()
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"]
  });

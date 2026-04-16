# ─── TriveraCore — Terraform Variables ────────────────────────────────────────

# ─── General ──────────────────────────────────────────────────────────────────

variable "project_name" {
  description = "Name prefix for all resources"
  type        = string
  default     = "triveracore"
}

variable "environment" {
  description = "Deployment environment (staging, production)"
  type        = string
  default     = "staging"

  validation {
    condition     = contains(["staging", "production"], var.environment)
    error_message = "Environment must be 'staging' or 'production'."
  }
}

variable "aws_region" {
  description = "AWS region for all resources"
  type        = string
  default     = "us-east-1"
}

# ─── Networking ───────────────────────────────────────────────────────────────

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "container_port" {
  description = "Port the application listens on inside the container"
  type        = number
  default     = 3000
}

# ─── Database ─────────────────────────────────────────────────────────────────

variable "db_name" {
  description = "MySQL database name"
  type        = string
  default     = "triveracore"
}

variable "db_username" {
  description = "MySQL master username"
  type        = string
  default     = "triveracore_admin"
}

variable "db_instance_count" {
  description = "Number of Aurora Serverless v2 instances (1 for staging, 2+ for production)"
  type        = number
  default     = 1
}

variable "db_min_capacity" {
  description = "Aurora Serverless v2 minimum ACU capacity (0.5 = lowest)"
  type        = number
  default     = 0.5
}

variable "db_max_capacity" {
  description = "Aurora Serverless v2 maximum ACU capacity"
  type        = number
  default     = 4
}

# ─── ECS / Fargate ────────────────────────────────────────────────────────────

variable "task_cpu" {
  description = "Fargate task CPU units (256, 512, 1024, 2048, 4096)"
  type        = string
  default     = "512"
}

variable "task_memory" {
  description = "Fargate task memory in MiB (512, 1024, 2048, ...)"
  type        = string
  default     = "1024"
}

variable "desired_count" {
  description = "Desired number of ECS tasks"
  type        = number
  default     = 1
}

variable "max_count" {
  description = "Maximum number of ECS tasks for auto-scaling"
  type        = number
  default     = 4
}

# ─── TLS / Domain ────────────────────────────────────────────────────────────

variable "acm_certificate_arn" {
  description = "ACM certificate ARN for HTTPS. Leave empty to serve HTTP only."
  type        = string
  default     = ""
}

# ─── Logging ──────────────────────────────────────────────────────────────────

variable "log_retention_days" {
  description = "CloudWatch log retention in days"
  type        = number
  default     = 30
}

# ─── Optional Services (pass via tfvars or env) ──────────────────────────────

variable "openai_api_key" {
  description = "OpenAI API key for AI features (optional)"
  type        = string
  default     = ""
  sensitive   = true
}

variable "smtp_host" {
  description = "SMTP server hostname (optional)"
  type        = string
  default     = ""
}

variable "smtp_port" {
  description = "SMTP server port"
  type        = string
  default     = "587"
}

variable "smtp_user" {
  description = "SMTP username (optional)"
  type        = string
  default     = ""
  sensitive   = true
}

variable "smtp_pass" {
  description = "SMTP password (optional)"
  type        = string
  default     = ""
  sensitive   = true
}

variable "notify_email" {
  description = "Email address for health alerts and notifications (optional)"
  type        = string
  default     = ""
}

variable "google_maps_api_key" {
  description = "Google Maps API key for location features (optional)"
  type        = string
  default     = ""
  sensitive   = true
}

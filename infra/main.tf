# Terraform settings and the AWS provider.
#
# The provider is pinned to us-east-2 because this AWS project
# (new AWS experience) can only create resources in that Region.

terraform {
  required_version = ">= 1.6"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.4"
    }
  }
}

variable "region" {
  description = "AWS Region for every resource. Must be the project's assigned Region."
  type        = string
  default     = "us-east-2"
}

provider "aws" {
  region = var.region

  # Every resource gets these tags, so it's easy to find (and clean up)
  # everything that belongs to this app in the AWS console.
  default_tags {
    tags = {
      Project   = "habit-tracker"
      ManagedBy = "terraform"
    }
  }
}

# Package the app's files into a zip and upload it to a private S3 bucket.
# The server downloads this zip when it starts.
#
# The zip's file name includes a hash of its contents. When you change the
# app and run `terraform apply` again, the name changes, which replaces the
# server with a new one running the new code.

data "archive_file" "app" {
  type        = "zip"
  output_path = "${path.module}/build/app.zip"

  source {
    filename = "app.py"
    content  = file("${path.module}/../app.py")
  }
  source {
    filename = "requirements.txt"
    content  = file("${path.module}/../requirements.txt")
  }
  source {
    filename = "schema.sql"
    content  = file("${path.module}/../schema.sql")
  }
  source {
    filename = "static/index.html"
    content  = file("${path.module}/../static/index.html")
  }
}

resource "aws_s3_bucket" "artifacts" {
  bucket_prefix = "habit-tracker-artifacts-"
  # Lets `terraform destroy` delete the bucket even though it has files in it.
  force_destroy = true
}

resource "aws_s3_bucket_public_access_block" "artifacts" {
  bucket                  = aws_s3_bucket.artifacts.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_object" "app" {
  bucket = aws_s3_bucket.artifacts.id
  key    = "app-${data.archive_file.app.output_md5}.zip"
  source = data.archive_file.app.output_path
  etag   = data.archive_file.app.output_md5
}

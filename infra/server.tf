# The web server (EC2) that runs the Flask app with gunicorn behind nginx.

# Latest Amazon Linux 2023 image, looked up each time instead of hardcoded.
data "aws_ssm_parameter" "al2023_ami" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64"
}

# --- Permissions for the server (IAM role) -------------------------------
# The server gets only what it needs:
#   - Systems Manager Session Manager, so you can open a terminal on it
#     from the AWS console or CLI without SSH keys or an open port 22
#   - read the app zip from the S3 bucket
#   - read the database URL parameter

resource "aws_iam_role" "web" {
  name = "habit-tracker-web"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "web_ssm" {
  role       = aws_iam_role.web.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_role_policy" "web_app" {
  name = "habit-tracker-app-access"
  role = aws_iam_role.web.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "ReadAppBundle"
        Effect   = "Allow"
        Action   = "s3:GetObject"
        Resource = "${aws_s3_bucket.artifacts.arn}/*"
      },
      {
        Sid      = "ReadDatabaseUrl"
        Effect   = "Allow"
        Action   = "ssm:GetParameter"
        Resource = aws_ssm_parameter.database_url.arn
      },
    ]
  })
}

resource "aws_iam_instance_profile" "web" {
  name = "habit-tracker-web"
  role = aws_iam_role.web.name
}

# --- The server ------------------------------------------------------------

resource "aws_instance" "web" {
  ami                         = data.aws_ssm_parameter.al2023_ami.value
  instance_type               = "t3.micro"
  subnet_id                   = data.aws_subnets.default.ids[0]
  vpc_security_group_ids      = [aws_security_group.web.id]
  iam_instance_profile        = aws_iam_instance_profile.web.name
  associate_public_ip_address = true

  # Require IMDSv2 (protects the server's credentials from SSRF attacks).
  metadata_options {
    http_tokens = "required"
  }

  root_block_device {
    volume_type = "gp3"
    encrypted   = true
  }

  # Startup script: installs the app and starts it. See user_data.sh.tftpl.
  user_data = templatefile("${path.module}/user_data.sh.tftpl", {
    region       = var.region
    bucket       = aws_s3_bucket.artifacts.id
    app_key      = aws_s3_object.app.key
    db_url_param = aws_ssm_parameter.database_url.name
  })
  # A new app zip means a new startup script, so build a fresh server.
  user_data_replace_on_change = true

  tags = {
    Name = "habit-tracker-web"
  }

  # The database and the role's permissions must exist before the server
  # boots, because the startup script uses both.
  depends_on = [
    aws_db_instance.db,
    aws_iam_role_policy.web_app,
    aws_iam_role_policy_attachment.web_ssm,
  ]

  # Ignore newer Amazon Linux images, so a new image release
  # doesn't replace the server on every apply.
  lifecycle {
    ignore_changes = [ami]
  }
}

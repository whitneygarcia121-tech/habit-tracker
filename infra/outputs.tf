# Values printed after `terraform apply`. Show them again with `terraform output`.

output "app_url" {
  description = "Open this in your browser"
  value       = "http://${aws_instance.web.public_dns}"
}

output "health_url" {
  description = "Should return {\"status\": \"ok\"} once the server has finished starting"
  value       = "http://${aws_instance.web.public_dns}/health"
}

output "instance_id" {
  description = "The web server's ID"
  value       = aws_instance.web.id
}

output "shell_command" {
  description = "Open a terminal on the server (no SSH key needed)"
  value       = "aws ssm start-session --target ${aws_instance.web.id} --region ${var.region}"
}

output "database_endpoint" {
  description = "Database host name (only reachable from the web server)"
  value       = aws_db_instance.db.address
}

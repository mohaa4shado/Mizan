  function togglePassword(id, button) {
            const input = document.getElementById(id);

            input.type = input.type === "password"
                ? "text"
                : "password";
        }

        document.getElementById("registerForm").addEventListener("submit", function(e) {
            e.preventDefault();

            const password = document.getElementById("password").value;
            const confirmPassword = document.getElementById("confirmPassword").value;

            if (password !== confirmPassword) {
                alert("Passwords do not match!");
                return;
            }

            alert("Account created successfully!");
        });
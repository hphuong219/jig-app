// jig-check.groovy — stage mẫu FR-97 (gate env) và FR-99 (bình luận MR) cho Jenkinsfile của một service CFM.
// Dán khối stage vào pipeline của repo service (repo tách, có shared/ riêng) hoặc của classforme-viper (có srcroot/).
//
// Agent chỉ cần python3 (stdlib) và git. Bộ lệnh `jig` là 4 tệp của cfm-devops-console: bin/jig, jig_check.py, jig_mr.py, kiem_env.py
// (cũng nằm trong Jig.app/Contents/Resources/cau/). JIG_HOME trỏ vào thư mục chứa chúng, ví dụ một bản checkout của factory-agent.
//
// Tệp secret của env đích: credential kiểu «Secret file» ở định dạng aws-sm `[{secret_key, secret_value}]` (Jig → Fetch tạo ra đúng tệp này).
// `jig check` chỉ đọc tên và kiểm khuôn value, không in value nào ra log.
//
// Thoát 0: qua. 1: có phát hiện mức chan (log có mã lỗi, tên biến, tệp:dòng trong mã) ⇒ stage đỏ. 2: không đo được ⇒ cũng đỏ, log nói vì sao.
// FR-99: build của MR (Jenkins GitLab plugin đặt gitlabMergeRequestIid, gitlabMergeRequestTargetProjectId, gitlabTargetBranch) thì thêm --gitlab-mr:
// đúng một bình luận liệt kê biến mới và env chưa có, lần sau sửa lại bình luận đó. Token GitLab chỉ cần quyền api trên project.

stage('Jig check env') {
    environment {
        JIG_HOME = "${env.JIG_HOME ?: '/opt/jig'}"
        JIG_ENV = 'uat'                                  // env đích của build này
        JIG_GITLAB_URL = 'https://gitlab.example.com'    // GitLab của tổ chức
    }
    steps {
        withCredentials([
            file(credentialsId: 'jig-aws-secrets-uat', variable: 'JIG_SECRETS'),
            string(credentialsId: 'jig-gitlab-token', variable: 'JIG_GITLAB_TOKEN'),
        ]) {
            script {
                def mr = env.gitlabMergeRequestIid ? '--gitlab-mr' : ''
                // sh dùng nháy đơn: Groovy không nội suy secret vào chuỗi lệnh
                def rc = sh(returnStatus: true, script: '''
                    set +x
                    git fetch --no-tags origin "${gitlabTargetBranch:-main}" >/dev/null 2>&1 || true
                    "$JIG_HOME/bin/jig" check --env "$JIG_ENV" --secrets "$JIG_SECRETS" ''' + mr + ''' .
                ''')
                if (rc == 1) {
                    error("jig check: ${env.JIG_ENV} is missing required env variables or has invalid values (see BLOCK lines above)")
                } else if (rc != 0) {
                    error("jig check could not measure (exit ${rc}); see the message above")
                }
            }
        }
    }
}

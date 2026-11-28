import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";

function ProtectedRoute({ children, allowedRole }) {
    const [loading, setLoading] = useState(true);
    const [authorized, setAuthorized] = useState(false);

    const navigate = useNavigate();

    useEffect(() => {
        let cancelled = false;

        async function checkAuth() {
            setLoading(true);
            setAuthorized(false);

            try {
                // 1. Verify authenticated identity.
                const {
                    data: { user },
                    error: userError
                } = await supabase.auth.getUser();

                if (cancelled) return;

                if (userError || !user) {
                    navigate("/", { replace: true });
                    return;
                }

                // 2. Membership is the sole application authorization source.
                const { data: memberships, error: membershipError } =
                    await supabase.rpc('aula_get_my_membership');
                if (cancelled) return;
                if (membershipError) throw membershipError;
                if (!Array.isArray(memberships) || memberships.length > 1) {
                    throw new Error('Invalid membership response');
                }
                const membership = memberships[0];
                if (!membership || membership.user_id !== user.id) {
                    navigate('/', { replace: true });
                    return;
                }
                const userRole = membership.role;
                if (!['student', 'teacher'].includes(userRole)) {
                    navigate('/', { replace: true });
                    return;
                }

                // 4. Validate route-specific role requirements.
                const isAllowed = !allowedRole
                    || (
                        Array.isArray(allowedRole)
                            ? allowedRole.includes(userRole)
                            : userRole === allowedRole
                    );

                if (!isAllowed) {
                    navigate("/", { replace: true });
                    return;
                }

                setAuthorized(true);

            } catch (error) {
                if (!cancelled) {
                    console.error(
                        "ProtectedRoute error:",
                        error
                    );

                    navigate("/", { replace: true });
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        checkAuth();

        return () => {
            cancelled = true;
        };

    }, [allowedRole, navigate]);

    if (loading) {
        return (
            <p style={{ padding: "2rem" }}>
                Cargando...
            </p>
        );
    }

    return authorized ? children : null;
}

export default ProtectedRoute;